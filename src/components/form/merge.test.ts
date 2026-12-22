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
// A line that can be calculated.
const finished = (id: string, over: Partial<DraftLine> = {}) =>
  line(id, { modelId: "known-model", requestsPerMonth: 1000, ...over });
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

  // Changed by the visitor, but with no model it cannot be calculated.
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
  ][])("replaces and counts an unfinished line that has %s", (_, over) => {
    const result = mergeLines(
      { lines: [line("mine", over)] },
      returned(2),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["r0", "r1"]);
    expect(result.replaced).toBe(1);
  });

  it("replaces blank lines and does not count them", () => {
    const result = mergeLines(
      { lines: [line("a"), line("b")] },
      returned(1),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["r0"]);
    expect(result.replaced).toBe(0);
  });

  it("keeps a finished line, after the new ones", () => {
    const result = mergeLines(
      { lines: [finished("mine")] },
      returned(2),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["r0", "r1", "mine"]);
    expect(result.draft.lines[2]).toEqual(finished("mine"));
    expect(result).toMatchObject({
      kept: 1,
      leftOut: 0,
      replaced: 0,
    });
  });

  it.each([
    ["no requests", { requestsPerMonth: 0 }],
    ["an emptied token field", { inputTokens: Number.NaN }],
  ])("replaces and counts a line with %s", (_, over) => {
    const result = mergeLines(
      { lines: [finished("mine", over)] },
      returned(1),
      models,
    );
    expect(ids(result.draft.lines)).toEqual(["r0"]);
    expect(result).toMatchObject({ kept: 0, replaced: 1 });
  });

  it("stops at the line limit and counts what was left out", () => {
    const mine = Array.from({ length: LIMITS.lines - 1 }, (_, i) =>
      finished(`m${i}`),
    );
    const result = mergeLines({ lines: mine }, returned(3), models);
    expect(result.draft.lines).toHaveLength(LIMITS.lines);
    expect(ids(result.draft.lines).slice(0, 2)).toEqual(["r0", "m0"]);
    expect(result.leftOut).toBe(2);
  });

  it("leaves everything out when the form is already full", () => {
    const mine = Array.from({ length: LIMITS.lines }, (_, i) =>
      finished(`m${i}`),
    );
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

describe("the helper's earlier lines", () => {
  // Finished lines, so that a changed one can be kept.
  const answer = [finished("r0"), finished("r1")];
  const first = mergeLines({ lines: [line("blank")] }, answer, models);

  it("are replaced by the new answer while unchanged, so nothing is counted twice", () => {
    const again = mergeLines(
      first.draft,
      returned(2, "again"),
      models,
      first.added,
    );
    expect(ids(again.draft.lines)).toEqual(["again0", "again1"]);
    expect(filledMessage(again)).toMatch(/^Found 2 lines\./);
  });

  it("are not counted as unfinished, even when they are", () => {
    const unfinished = mergeLines(
      { lines: [line("blank")] },
      [line("r0", { requestsPerMonth: 1000 })],
      models,
    );
    const again = mergeLines(
      unfinished.draft,
      returned(1, "again"),
      models,
      unfinished.added,
    );
    expect(ids(again.draft.lines)).toEqual(["again0"]);
    expect(again.replaced).toBe(0);
  });

  it("stay once the visitor has changed them, and the message counts what is kept", () => {
    const [a, b] = first.draft.lines;
    const again = mergeLines(
      { lines: [{ ...a, requestsPerMonth: 5 }, b] },
      returned(2, "again"),
      models,
      first.added,
    );
    expect(ids(again.draft.lines)).toEqual(["again0", "again1", "r0"]);
    expect(filledMessage(again)).toMatch(
      /^Added 2 lines above the 1 already here\./,
    );
  });
});

describe("filledMessage", () => {
  const marked = (n: number) => returned(n);
  const sure = (n: number) => returned(n).map((l) => ({ ...l, inferred: [] }));

  it("counts the lines found and asks the visitor to check the marked values", () => {
    expect(
      filledMessage({ added: marked(1), kept: 0, leftOut: 0, replaced: 0 }),
    ).toBe(
      "Found 1 line. Check the values marked • in each line, then press Calculate.",
    );
  });

  it("says nothing about marks when no value is marked", () => {
    expect(
      filledMessage({ added: sure(2), kept: 0, leftOut: 0, replaced: 0 }),
    ).toBe("Found 2 lines.");
  });

  it("says how many lines did not fit", () => {
    expect(
      filledMessage({ added: sure(1), kept: 0, leftOut: 2, replaced: 0 }),
    ).toBe(
      "Found 3 lines. 2 lines did not fit (the form holds up to 10) and were left out.",
    );
    expect(
      filledMessage({ added: sure(2), kept: 8, leftOut: 1, replaced: 0 }),
    ).toBe(
      "Added 2 lines above the 8 already here. 1 line did not fit (the form holds up to 10) and was left out.",
    );
  });

  it("says how many unfinished lines it replaced", () => {
    expect(
      filledMessage({ added: sure(1), kept: 0, leftOut: 0, replaced: 1 }),
    ).toBe("Found 1 line. Replaced 1 unfinished line.");
    expect(
      filledMessage({ added: marked(1), kept: 1, leftOut: 0, replaced: 2 }),
    ).toBe(
      "Added 1 line above the 1 already here. Replaced 2 unfinished lines. Check the values marked • in each line, then press Calculate.",
    );
  });
});
