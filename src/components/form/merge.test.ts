import { describe, expect, it } from "vitest";
import { type DraftLine, LIMITS } from "@/schema/workload";
import { emptyLine, type ModelChoice } from "./draft";
import { filledMessage, mergeLines } from "./merge";

const models: ModelChoice[] = [
  {
    id: "known-model",
    name: "Known",
    provider: "openai",
    providerLabel: "OpenAI",
    legacy: false,
    caching: "automatic",
    batch: true,
  },
];

const line = (id: string, over: Partial<DraftLine> = {}): DraftLine => ({
  ...emptyLine(id),
  ...over,
});
const returned = (n: number, prefix = "r") =>
  Array.from({ length: n }, (_, i) =>
    line(`${prefix}${i}`, { label: `Returned ${i}`, requestsPerMonth: 1000 }),
  );
const ids = (lines: DraftLine[]) => lines.map((l) => l.id);

describe("mergeLines", () => {
  it("replaces an untouched draft (a fresh line, whatever its id)", () => {
    const result = mergeLines({ lines: [line("blank")] }, returned(2), models);
    expect(ids(result.draft.lines)).toEqual(["r0", "r1"]);
    expect(result.leftOut).toBe(0);
  });

  it("treats a fresh line read back from storage (other key order) as untouched", () => {
    const { inferred, id, ...rest } = line("saved");
    const reordered = { inferred, ...rest, id } satisfies DraftLine;
    const result = mergeLines({ lines: [reordered] }, returned(1), models);
    expect(ids(result.draft.lines)).toEqual(["r0"]);
  });

  // Any single field the visitor changed from a fresh line keeps that line.
  it.each([
    ["a label", { label: "Support bot" }],
    ["a model", { modelId: "known-model" }],
    ["a request count", { requestsPerMonth: 0 }],
    ["a task", { task: "code" }],
    ["a quality", { quality: "frontier" }],
    ["input tokens", { inputTokens: 1501 }],
    ["output tokens", { outputTokens: 399 }],
    ["a repeated-prompt share", { cachedPrefixShare: 0.05 }],
    ["a can-wait share", { batchableShare: 0.05 }],
    ["prompt caching ticked", { usesCaching: true }],
    ["batch pricing ticked", { usesBatch: true }],
    ["a default token count confirmed", { inferred: ["outputTokens"] }],
  ] satisfies [
    string,
    Partial<DraftLine>,
  ][])("appends after a single line that has %s", (_, over) => {
    const result = mergeLines(
      { lines: [line("mine", over)] },
      returned(2),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["mine", "r0", "r1"]);
    expect(result.draft.lines[0]).toEqual(line("mine", over));
    expect(result.leftOut).toBe(0);
  });

  it("appends after two lines even when both are blank", () => {
    const result = mergeLines(
      { lines: [line("a"), line("b")] },
      returned(1),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["a", "b", "r0"]);
  });

  it("stops at the line limit and counts what was left out", () => {
    const mine = returned(LIMITS.lines - 1, "m");
    const result = mergeLines({ lines: mine }, returned(3), models);
    expect(result.draft.lines).toHaveLength(LIMITS.lines);
    expect(ids(result.draft.lines).slice(-1)).toEqual(["r0"]);
    expect(result.leftOut).toBe(2);
  });

  it("leaves everything out when the form is already full", () => {
    const mine = returned(LIMITS.lines, "m");
    const result = mergeLines({ lines: mine }, returned(2), models);
    expect(result.draft.lines).toEqual(mine);
    expect(result.leftOut).toBe(2);
  });

  it("clears a model that is not among the choices, and keeps a known one", () => {
    const result = mergeLines(
      { lines: [line("blank")] },
      [
        line("r0", { modelId: "made-up", inferred: ["modelId"] }),
        line("r1", { modelId: "known-model", inferred: ["modelId"] }),
      ],
      models,
    );
    expect(result.draft.lines.map((l) => l.modelId)).toEqual([
      null,
      "known-model",
    ]);
    expect(result.draft.lines[1].inferred).toEqual(["modelId"]);
  });
});

describe("filledMessage", () => {
  it("counts the lines found and asks the visitor to check them", () => {
    expect(filledMessage(1, 0)).toBe(
      "Found 1 line. Check the values marked • in each line, then press Calculate.",
    );
    expect(filledMessage(2, 0)).toBe(
      "Found 2 lines. Check the values marked • in each line, then press Calculate.",
    );
  });

  it("says how many lines did not fit", () => {
    expect(filledMessage(3, 2)).toBe(
      "Found 3 lines. Check the values marked • in each line, then press Calculate. 2 lines did not fit (the form holds up to 10) and were left out.",
    );
    expect(filledMessage(3, 1)).toMatch(/ 1 line did not fit /);
  });
});
