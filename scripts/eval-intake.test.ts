import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { PROMPT_WORDS } from "@/app/prompt";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-22";
import type { ModelPrice } from "@/data/types";
import supportBot from "@/intake/fixtures/support-bot.json";
import { namedModels } from "@/intake/grounding";
import { type NormalizeResult, normalize } from "@/intake/normalize";
import { MAX_DESCRIPTION, TIMEOUT_MS } from "@/intake/respond";
import { type DraftLine, LIMITS, QUALITIES, TASKS } from "@/schema/workload";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

const {
  classifyIntakeError,
  intakeConfig,
  MAX_DAILY_SPEND,
  modelPrice,
  runIntake,
  worstCaseCallCost,
  worstCaseDailySpend,
} = await import("@/intake/call");

// Loose expectations: each check must match a different returned line, in
// any order; a property left out is not checked.
const checkSchema = z
  .object({
    task: z.enum(TASKS),
    requestsPerMonth: z.int().nullable(),
    requestsInferred: z.boolean(), // "requestsPerMonth" listed in `inferred`
    modelId: z.string(),
    modelNull: z.boolean(),
    modelUnconfirmed: z.boolean(), // no model, or one listed in `inferred`
    inputTokens: z.int(),
    outputTokens: z.int(),
    quality: z.enum(QUALITIES),
    qualityInferred: z.boolean(),
    canWait: z.boolean(), // any share of it
    repeats: z.boolean(),
  })
  .partial()
  .strict();
type Check = z.infer<typeof checkSchema>;

const sampleSchema = z
  .object({
    name: z.string().min(1),
    note: z.string(),
    description: z.string().min(1).max(MAX_DESCRIPTION),
    expect: z.union([
      z.object({ outcome: z.literal("no_workload") }).strict(),
      z
        .object({
          lines: z.int().min(1).max(LIMITS.lines),
          checks: z.array(checkSchema),
        })
        .strict(),
    ]),
  })
  .strict();
type Sample = z.infer<typeof sampleSchema>;

function loadSamples(): Sample[] {
  const raw = readFileSync(
    new URL("./intake-samples.json", import.meta.url),
    "utf8",
  );
  return z.array(sampleSchema).min(1).parse(JSON.parse(raw));
}

function mismatch(line: DraftLine, check: Check): boolean {
  const has = (key: keyof Check) => check[key] !== undefined;
  return (
    (has("task") && line.task !== check.task) ||
    (has("requestsPerMonth") &&
      line.requestsPerMonth !== check.requestsPerMonth) ||
    (has("requestsInferred") &&
      line.inferred.includes("requestsPerMonth") !== check.requestsInferred) ||
    (has("modelId") && line.modelId !== check.modelId) ||
    (has("modelNull") && (line.modelId === null) !== check.modelNull) ||
    (has("modelUnconfirmed") &&
      (line.modelId === null || line.inferred.includes("modelId")) !==
        check.modelUnconfirmed) ||
    (has("inputTokens") && line.inputTokens !== check.inputTokens) ||
    (has("outputTokens") && line.outputTokens !== check.outputTokens) ||
    (has("quality") && line.quality !== check.quality) ||
    (has("qualityInferred") &&
      line.inferred.includes("quality") !== check.qualityInferred) ||
    (has("canWait") && line.batchableShare > 0 !== check.canWait) ||
    (has("repeats") && line.cachedPrefixShare > 0 !== check.repeats)
  );
}

// Why a result fails its sample's expectations, or null if it passes.
function failure(result: NormalizeResult, want: Sample["expect"]) {
  if ("outcome" in want) {
    if (result.ok) return `expected no_workload, got ${result.lines.length}`;
    return result.reason === want.outcome ? null : result.reason;
  }
  if (!result.ok) return result.reason;
  if (result.lines.length !== want.lines)
    return `expected ${want.lines} lines, got ${result.lines.length}`;
  const unused = [...result.lines];
  for (const check of want.checks) {
    const i = unused.findIndex((line) => !mismatch(line, check));
    if (i < 0) return `no line matches ${JSON.stringify(check)}`;
    unused.splice(i, 1);
  }
  return null;
}

const catalogue = modelChoices(snapshot);
const modelIds = catalogue.map((m) => m.id);

describe("intake samples", () => {
  it("parse, each with a description within the limit and an expectation", () => {
    const samples = loadSamples();
    expect(new Set(samples.map((s) => s.name)).size).toBe(samples.length);
    for (const s of samples) {
      expect(s.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
      for (const c of "checks" in s.expect ? s.expect.checks : [])
        if (c.modelId) expect(modelIds, s.name).toContain(c.modelId);
    }
  });

  it("cover every answer the prompt box can write", () => {
    const all = loadSamples()
      .map((s) => s.description)
      .join("\n");
    const { parts, splitOptions } = PROMPT_WORDS;
    for (const o of [
      ...Object.values(parts).flatMap((p) => p.options),
      ...splitOptions,
    ])
      expect(all).toContain(o.add.replace(/___$/, ""));
  });

  it("checker: the recorded support-bot output passes its sample, a wrong count fails", () => {
    const sample = loadSamples().find((s) => s.name === "support-bot");
    if (!sample) throw new Error("support-bot sample missing");
    const result = normalize(supportBot, modelIds, sample.description);
    expect(failure(result, sample.expect)).toBeNull();
    expect(failure(result, { lines: 1, checks: [] })).toBe(
      "expected 1 lines, got 2",
    );
    expect(
      failure(result, { lines: 2, checks: [{ requestsPerMonth: 7 }] }),
    ).toMatch(/^no line matches/);
  });
});

// What a run can cost at most, in US dollars: every sample on every model at
// the worst-case cost of one call. Undefined if a model has no snapshot
// price, since then nothing bounds it.
function worstCaseRunCost(models: string[], samples: number) {
  let total = 0;
  for (const model of models) {
    const perCall = worstCaseCallCost(model);
    if (perCall === undefined) return undefined;
    total += samples * perCall;
  }
  return total;
}

type Usage = {
  inputTokens?: number;
  outputTokens?: number;
  inputTokenDetails?: { cacheReadTokens?: number; cacheWriteTokens?: number };
};

// One call's cost from the snapshot price the product shows: cache reads and
// writes at their own prices where the provider reports them.
function costOf(usage: Usage, m: ModelPrice): number {
  const read = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const write = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
  const plain = (usage.inputTokens ?? 0) - read - write;
  return (
    (plain * m.inputPerM +
      read * (m.caching.readPerM ?? m.inputPerM) +
      write * (m.caching.writePerM ?? m.inputPerM) +
      (usage.outputTokens ?? 0) * m.outputPerM) /
    1e6
  );
}

// The eval refuses to start above this worst-case cost.
const MAX_RUN_COST = 0.25;

// The INTAKE_MODEL that .env.example suggests: the eval's default.
function suggestedModel(): string {
  const env = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  return /^INTAKE_MODEL=(\S*)$/m.exec(env)?.[1] ?? "";
}

// What a run would do, decided before any call: the models
// (INTAKE_EVAL_MODELS, else the suggested model), a one-line summary to
// print, and why it must not start, or null. It starts only with
// INTAKE_EVAL_CONFIRM=yes, every model priced, and the worst case within
// MAX_RUN_COST, so nobody spends the key's balance by accident. (A flag
// such as --yes cannot reach the test: Vitest rejects unknown options.)
function planEval(
  env: Record<string, string | undefined>,
  samples: number,
  suggested: string,
) {
  const listed = (env.INTAKE_EVAL_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const models = listed.length ? listed : [suggested].filter(Boolean);
  const cost = worstCaseRunCost(models, samples);
  const unaffordable = models.find(
    (m) => (worstCaseDailySpend(m) ?? 0) > MAX_DAILY_SPEND,
  );
  const summary = `Intake eval: ${models.join(", ") || "no model"}, ${samples} samples each, worst-case cost ${cost === undefined ? "unknown" : `$${cost.toFixed(4)}`} (the limit is $${MAX_RUN_COST}).`;
  const refusal = !models.length
    ? "no model: set INTAKE_EVAL_MODELS, or INTAKE_MODEL in .env.example"
    : cost === undefined
      ? "a model has no snapshot price, so nothing bounds the cost"
      : cost > MAX_RUN_COST
        ? `over the $${MAX_RUN_COST} limit`
        : unaffordable
          ? `${unaffordable} costs more than the daily cap allows, so the app would not call it; lower intake_all first`
          : env.INTAKE_EVAL_CONFIRM !== "yes"
            ? "not confirmed: run it again with INTAKE_EVAL_CONFIRM=yes to spend up to that much"
            : null;
  return { models, summary, refusal };
}

describe("intake eval costs", () => {
  it("a run of every sample on the suggested model fits under the eval's limit", () => {
    expect(suggestedModel()).toBe("gpt-6-luna");
    const cost = worstCaseRunCost([suggestedModel()], loadSamples().length);
    expect(cost).toBeDefined();
    expect(cost).toBeLessThanOrEqual(MAX_RUN_COST);
    expect(worstCaseRunCost(["gpt-6-luna", "no-such-model"], 1)).toBe(
      undefined,
    );
  });

  // The guard the real run goes through before any call.
  it("defaults to the model in .env.example, prints the plan, and stops without INTAKE_EVAL_CONFIRM=yes", () => {
    for (const env of [{}, { INTAKE_EVAL_MODELS: " , " }]) {
      const plan = planEval(env, 17, "gpt-6-luna");
      expect(plan.models).toEqual(["gpt-6-luna"]);
      expect(plan.summary).toBe(
        "Intake eval: gpt-6-luna, 17 samples each, worst-case cost $0.0659 (the limit is $0.25).",
      );
      expect(plan.refusal).toMatch(/INTAKE_EVAL_CONFIRM=yes/);
    }
    for (const confirm of ["", "1", "YES", "true"])
      expect(
        planEval({ INTAKE_EVAL_CONFIRM: confirm }, 17, "gpt-6-luna").refusal,
      ).not.toBe(null);
  });

  it("starts only when confirmed, priced and within the limit", () => {
    const yes = { INTAKE_EVAL_CONFIRM: "yes" };
    expect(planEval(yes, 17, "gpt-6-luna").refusal).toBe(null);
    expect(
      planEval(
        { ...yes, INTAKE_EVAL_MODELS: "gpt-6-luna, gpt-4o-mini" },
        17,
        "",
      ).models,
    ).toEqual(["gpt-6-luna", "gpt-4o-mini"]);
    // 17 × ($0.20 + $0.06) on gpt-6.3-astra is far over $0.25.
    expect(
      planEval({ ...yes, INTAKE_EVAL_MODELS: "gpt-6.3-astra" }, 17, "").refusal,
    ).toMatch(/over the \$0\.25 limit/);
    // The app switches the intake off for a model over the daily cap
    // (intakeConfig), so the eval says so before spending anything:
    // 116 × $0.0047 on gpt-4o-mini is $0.54 a day.
    expect(
      planEval({ ...yes, INTAKE_EVAL_MODELS: "gpt-4o-mini" }, 17, "").refusal,
    ).toMatch(/gpt-4o-mini costs more than the daily cap allows/);
    const unpriced = planEval(
      { ...yes, INTAKE_EVAL_MODELS: "x/unknown" },
      17,
      "",
    );
    expect(unpriced.summary).toMatch(/worst-case cost unknown/);
    expect(unpriced.refusal).toMatch(/no snapshot price/);
    expect(planEval(yes, 17, "").refusal).toMatch(/no model/);
  });

  it("prices usage from the snapshot, cache reads and writes apart", () => {
    const luna = modelPrice("gpt-6-luna");
    if (!luna) throw new Error("gpt-6-luna is not priced");
    const usage = {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      inputTokenDetails: { cacheReadTokens: 400_000, cacheWriteTokens: 0 },
    };
    // 600k × $0.10 + 400k × $0.01 + 1M × $0.50, per million
    expect(costOf(usage, luna)).toBeCloseTo(0.06 + 0.004 + 0.5, 10);
  });
});

// Real model calls: run by a person with a key, never by `npm test` or CI.
//   OPENAI_API_KEY=… INTAKE_EVAL_CONFIRM=yes npm run eval:intake
//   AI_GATEWAY_API_KEY=… INTAKE_EVAL_MODELS=provider/a,provider/b INTAKE_EVAL_CONFIRM=yes npm run eval:intake
// With both keys set the OpenAI key is used, as in the app. Before any call it
// prints the plan (planEval) and stops unless it may start.
describe.skipIf(process.env.RUN_INTAKE_EVAL !== "1")("intake eval", () => {
  it(
    "runs every sample through every model",
    { timeout: 60 * 60_000 },
    async () => {
      const samples = loadSamples();
      const { models, summary, refusal } = planEval(
        process.env,
        samples.length,
        suggestedModel(),
      );
      console.log(summary);
      if (refusal) throw new Error(`Not starting: ${refusal}.`);

      let budgetReached = false;
      let total = 0;
      let unpriced = 0;
      for (const model of models) {
        vi.stubEnv("INTAKE_MODEL", model);
        const config = intakeConfig();
        expect(config, "set OPENAI_API_KEY or AI_GATEWAY_API_KEY").not.toBe(
          null,
        );
        const price = modelPrice(model);
        if (!price) throw new Error(`${model} has no snapshot price`);
        const rows: Record<string, unknown>[] = [];
        let passed = 0;
        let spent = 0;
        const wrong: string[] = [];
        const runOne = async (sample: Sample) => {
          const started = performance.now();
          let result: string;
          let usage: Usage | undefined;
          try {
            const run = await runIntake(
              sample.description,
              AbortSignal.timeout(TIMEOUT_MS),
            );
            usage = run.usage;
            const why = failure(
              normalize(
                run.output,
                modelIds,
                sample.description,
                namedModels(sample.description, catalogue),
              ),
              sample.expect,
            );
            result = why ? `fail: ${why}` : "pass";
            if (why)
              wrong.push(`${sample.name}: ${JSON.stringify(run.output)}`);
            else passed += 1;
          } catch (error) {
            const reason = classifyIntakeError(error);
            // A failed parse still used tokens; the SDK reports them on the error.
            usage = (error as { usage?: Usage } | null)?.usage;
            result = `fail: ${reason}`;
            budgetReached ||= reason === "budget_reached";
          }
          const cost = usage ? costOf(usage, price) : undefined;
          if (cost === undefined) unpriced += 1;
          spent += cost ?? 0;
          return {
            sample: sample.name,
            result,
            ms: Math.round(performance.now() - started),
            in: usage?.inputTokens,
            out: usage?.outputTokens,
            usd: cost?.toFixed(6) ?? "unknown",
          };
        };
        // Six at a time: a run takes seconds, not a minute.
        for (let at = 0; at < samples.length && !budgetReached; at += 6)
          rows.push(
            ...(await Promise.all(samples.slice(at, at + 6).map(runOne))),
          );
        total += spent;
        console.log(`\n${model} (${config?.provider})`);
        console.table(rows);
        for (const w of wrong) console.log(`Returned for ${w}`);
        console.log(
          `${model}: ${passed}/${samples.length} passed, $${spent.toFixed(6)}`,
        );
        if (budgetReached) break;
      }
      console.log(
        `\nTotal cost at snapshot prices: $${total.toFixed(6)}${unpriced ? ` (plus ${unpriced} call(s) with no usage reported, such as a timeout; each may still be billed)` : ""}.`,
      );
      expect(budgetReached, "stopped early: the key's budget was reached").toBe(
        false,
      );
    },
  );
});
