import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { snapshot } from "@/data/snapshots/2026-12-20";
import type { ModelPrice } from "@/data/types";
import supportBot from "@/intake/fixtures/support-bot.json";
import { type NormalizeResult, normalize } from "@/intake/normalize";
import { MAX_DESCRIPTION, TIMEOUT_MS } from "@/intake/respond";
import { type DraftLine, LIMITS, TASKS } from "@/schema/workload";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

const {
  classifyIntakeError,
  intakeConfig,
  modelPrice,
  runIntake,
  worstCaseCallCost,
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
    (has("outputTokens") && line.outputTokens !== check.outputTokens)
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

const modelIds = snapshot.models.map((m) => m.id);

describe("intake samples", () => {
  it("parse, each with a description within the limit and an expectation", () => {
    const samples = loadSamples();
    expect(new Set(samples.map((s) => s.name)).size).toBe(samples.length);
    for (const s of samples) {
      expect(s.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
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

describe("intake eval costs", () => {
  it("a run of every sample on the suggested model fits under the eval's limit", () => {
    const cost = worstCaseRunCost(["gpt-6-luna"], loadSamples().length);
    expect(cost).toBeDefined();
    expect(cost).toBeLessThanOrEqual(MAX_RUN_COST);
    expect(worstCaseRunCost(["gpt-6-luna", "no-such-model"], 1)).toBe(
      undefined,
    );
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
//   OPENAI_API_KEY=… INTAKE_EVAL_MODELS=gpt-6-luna npm run eval:intake
//   AI_GATEWAY_API_KEY=… INTAKE_EVAL_MODELS=provider/a,provider/b npm run eval:intake
// With both keys set the OpenAI key is used, as in the app. Before any call it
// prints the run's worst-case cost and refuses to start above MAX_RUN_COST.
describe.skipIf(process.env.RUN_INTAKE_EVAL !== "1")("intake eval", () => {
  it(
    "runs every sample through every model",
    { timeout: 60 * 60_000 },
    async () => {
      const models = (process.env.INTAKE_EVAL_MODELS ?? "")
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);
      expect(models, "set INTAKE_EVAL_MODELS").not.toHaveLength(0);
      const samples = loadSamples();
      const estimate = worstCaseRunCost(models, samples.length);
      console.log(
        `Worst-case cost of this run: ${estimate === undefined ? "unknown (a model has no snapshot price)" : `$${estimate.toFixed(4)}`} for ${samples.length} samples × ${models.length} model(s); the limit is $${MAX_RUN_COST}.`,
      );
      expect(estimate, "a model has no snapshot price").toBeDefined();
      expect(estimate, "over the run's cost limit").toBeLessThanOrEqual(
        MAX_RUN_COST,
      );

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
        const rows = [];
        let passed = 0;
        let spent = 0;
        for (const sample of samples) {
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
              normalize(run.output, modelIds, sample.description),
              sample.expect,
            );
            result = why ? `fail: ${why}` : "pass";
            if (!why) passed += 1;
          } catch (error) {
            const reason = classifyIntakeError(error);
            // A failed parse still used tokens; the SDK reports them on the error.
            usage = (error as { usage?: Usage } | null)?.usage;
            result = `fail: ${reason}`;
            budgetReached = reason === "budget_reached";
          }
          const cost = usage ? costOf(usage, price) : undefined;
          if (cost === undefined) unpriced += 1;
          spent += cost ?? 0;
          rows.push({
            sample: sample.name,
            result,
            ms: Math.round(performance.now() - started),
            in: usage?.inputTokens,
            out: usage?.outputTokens,
            usd: cost?.toFixed(6) ?? "unknown",
          });
          if (budgetReached) break;
        }
        total += spent;
        console.log(`\n${model} (${config?.provider})`);
        console.table(rows);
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
