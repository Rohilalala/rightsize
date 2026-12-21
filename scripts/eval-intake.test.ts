import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { snapshot } from "@/data/snapshots/2026-12-20";
import supportBot from "@/intake/fixtures/support-bot.json";
import { type NormalizeResult, normalize } from "@/intake/normalize";
import { MAX_DESCRIPTION, TIMEOUT_MS } from "@/intake/respond";
import { type DraftLine, LIMITS, TASKS } from "@/schema/workload";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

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

// Real model calls: run by a person with a key, never by `npm test` or CI.
//   AI_GATEWAY_API_KEY=… INTAKE_EVAL_MODELS=provider/a,provider/b npm run eval:intake
describe.skipIf(process.env.RUN_INTAKE_EVAL !== "1")("intake eval", () => {
  it(
    "runs every sample through every model",
    { timeout: 60 * 60_000 },
    async () => {
      const { classifyIntakeError, runIntake } = await import("@/intake/call");
      const models = (process.env.INTAKE_EVAL_MODELS ?? "")
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);
      expect(models, "set INTAKE_EVAL_MODELS").not.toHaveLength(0);
      expect(
        process.env.AI_GATEWAY_API_KEY,
        "set AI_GATEWAY_API_KEY",
      ).toBeTruthy();
      const samples = loadSamples();
      let budgetReached = false;

      for (const model of models) {
        vi.stubEnv("INTAKE_MODEL", model);
        const rows = [];
        for (const sample of samples) {
          const started = performance.now();
          let result: string;
          let tokens = "";
          try {
            const { output, usage } = await runIntake(
              sample.description,
              AbortSignal.timeout(TIMEOUT_MS),
            );
            tokens = `${usage.inputTokens} in, ${usage.outputTokens} out`;
            const why = failure(
              normalize(output, modelIds, sample.description),
              sample.expect,
            );
            result = why ? `fail: ${why}` : "pass";
          } catch (error) {
            const reason = classifyIntakeError(error);
            // A failed parse still used tokens; the SDK reports them on the error.
            const used = (
              error as {
                usage?: { inputTokens?: number; outputTokens?: number };
              } | null
            )?.usage;
            if (used)
              tokens = `${used.inputTokens} in, ${used.outputTokens} out`;
            result = `fail: ${reason}`;
            budgetReached = reason === "budget_reached";
          }
          rows.push({
            sample: sample.name,
            result,
            ms: Math.round(performance.now() - started),
            tokens,
          });
          if (budgetReached) break;
        }
        console.log(`\n${model}`);
        console.table(rows);
        if (budgetReached) break;
      }
      expect(
        budgetReached,
        "stopped early: the gateway budget was reached",
      ).toBe(false);
    },
  );
});
