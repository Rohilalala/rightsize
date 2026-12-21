import { describe, expect, it } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-20";
import { type DraftLine, draftWorkloadSchema } from "@/schema/workload";
import filledFromTable from "./fixtures/filled-from-table.json";
import fullyStated from "./fixtures/fully-stated.json";
import smuggledKeys from "./fixtures/smuggled-keys.json";
import supportBot from "./fixtures/support-bot.json";
import unknownModel from "./fixtures/unknown-model.json";
import vagueModel from "./fixtures/vague-model.json";
import { CAN_WAIT_SHARE, normalize, SHARED_PREFIX_SHARE } from "./normalize";

const modelIds = snapshot.models.map((m) => m.id);
const invalid = { ok: false, reason: "invalid_output" };

// Every ok result must load into the form as it is.
function draftLines(raw: unknown): DraftLine[] {
  const result = normalize(raw, modelIds);
  if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
  expect(draftWorkloadSchema.safeParse({ lines: result.lines }).success).toBe(
    true,
  );
  for (const line of result.lines) expect(line.id).toMatch(/^[0-9a-f-]{32,}$/);
  expect(new Set(result.lines.map((l) => l.id)).size).toBe(result.lines.length);
  return result.lines;
}

const stated = fullyStated.lines[0];

describe("share defaults", () => {
  it("are the documented values", () => {
    expect(SHARED_PREFIX_SHARE).toBe(0.6);
    expect(CAN_WAIT_SHARE).toBe(1);
  });
});

describe("normalize: valid output", () => {
  it("turns the support-bot description into two draft lines, marking every unstated value", () => {
    const [bot, tagging] = draftLines(supportBot);
    expect(bot).toEqual({
      id: bot.id,
      label: "Support bot",
      modelId: "gpt-4o",
      requestsPerMonth: 40_000,
      inputTokens: 4_000, // chat, long prompt
      outputTokens: 400, // chat, medium response
      task: "chat",
      quality: "good_enough",
      cachedPrefixShare: 0.6,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
      inferred: [
        "modelId",
        "requestsPerMonth", // chats can be several requests each
        "quality",
        "inputTokens",
        "outputTokens",
        "cachedPrefixShare",
        "batchableShare",
      ],
    });
    expect(tagging).toEqual({
      id: tagging.id,
      label: "Nightly ticket tagging",
      modelId: null,
      requestsPerMonth: 200_000,
      inputTokens: 800, // classification, medium prompt
      outputTokens: 50, // classification, medium response
      task: "classification",
      quality: "good_enough",
      cachedPrefixShare: 0,
      batchableShare: 1,
      usesCaching: false,
      usesBatch: false,
      inferred: [
        "requestsPerMonth", // per night or in total: the period is ambiguous
        "quality",
        "inputTokens",
        "outputTokens",
        "cachedPrefixShare",
        "batchableShare",
      ],
    });
  });

  it("marks nothing when every value was stated", () => {
    const [line] = draftLines(fullyStated);
    expect(line).toEqual({
      id: line.id,
      label: "Contract review",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 25_000,
      inputTokens: 12_000,
      outputTokens: 900,
      task: "summarisation",
      quality: "frontier",
      cachedPrefixShare: 0,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
      inferred: [],
    });
  });

  it("clears a model ID that is not in the catalogue without failing or marking it", () => {
    const lines = draftLines(unknownModel);
    expect(lines.map((l) => [l.modelId, l.inferred])).toEqual([
      [null, []],
      [null, []],
    ]);
  });

  it("keeps a known model the user did not name exactly, and marks it", () => {
    const [line] = draftLines(vagueModel);
    expect(line.modelId).toBe("claude-sonnet-5-5");
    expect(line.inferred).toEqual(["modelId"]);
  });

  it("fills missing token counts from the table for the line's task and length hint", () => {
    const [noTask, summary] = draftLines(filledFromTable);
    // task null → chat; promptLength "long" → chat's long input default
    expect(noTask).toMatchObject({
      task: "chat",
      inputTokens: 4_000,
      outputTokens: 400,
      inferred: ["task", "inputTokens", "outputTokens"],
    });
    // promptLength null → summarisation's medium input; responseLength "short"
    expect(summary).toMatchObject({
      task: "summarisation",
      inputTokens: 5_000,
      outputTokens: 150,
      inferred: ["inputTokens", "outputTokens"],
    });
  });

  it("ignores keys the model was not asked for", () => {
    const [line] = draftLines(smuggledKeys);
    expect(Object.keys(line).sort()).toEqual(
      [
        "id",
        "label",
        "modelId",
        "requestsPerMonth",
        "inputTokens",
        "outputTokens",
        "task",
        "quality",
        "cachedPrefixShare",
        "batchableShare",
        "usesCaching",
        "usesBatch",
        "inferred",
      ].sort(),
    );
    expect(line.id).not.toBe("attacker-chosen-id");
    expect(line).toMatchObject({
      usesBatch: false,
      usesCaching: false,
      cachedPrefixShare: 0,
      inferred: [
        "modelId",
        "requestsPerMonth",
        "task",
        "quality",
        "inputTokens",
        "outputTokens",
        "cachedPrefixShare",
        "batchableShare",
      ],
    });
  });

  it.each([
    [40_000, true, ["requestsPerMonth"]],
    [40_000, false, []],
    [null, true, []],
  ])("volume %s with volumeAssumed %s → inferred %j", (requests, assumed, inferred) => {
    const raw = {
      lines: [
        { ...stated, requestsPerMonth: requests, volumeAssumed: assumed },
      ],
    };
    const [line] = draftLines(raw);
    expect(line.requestsPerMonth).toBe(requests);
    expect(line.inferred).toEqual(inferred);
  });
});

describe("normalize: labels", () => {
  const labelled = (label: string | null) =>
    draftLines({ lines: [{ ...stated, label }] })[0];

  it("uses an empty label when the model gave none", () => {
    expect(labelled(null).label).toBe("");
    expect(labelled(null).inferred).toEqual([]);
  });

  it("trims whitespace", () => {
    expect(labelled("  Support bot \n").label).toBe("Support bot");
  });

  it.each([61, 250])("cuts a %i-character label to 60", (n) => {
    const long = "abcdefghij".repeat(30).slice(0, n);
    expect(labelled(long).label).toBe(long.slice(0, 60));
  });
});

describe("normalize: rejected output", () => {
  it.each([1e30, -5, 1.5])("rejects requestsPerMonth %s", (n) => {
    const raw = { lines: [{ ...stated, requestsPerMonth: n }] };
    expect(normalize(raw, modelIds)).toEqual(invalid);
  });

  it("rejects a label over 300 characters", () => {
    const raw = { lines: [{ ...stated, label: "a".repeat(301) }] };
    expect(normalize(raw, modelIds)).toEqual(invalid);
  });

  it("rejects a task outside the six task types", () => {
    const raw = { lines: [{ ...stated, task: "translation" }] };
    expect(normalize(raw, modelIds)).toEqual(invalid);
  });

  it("rejects a line with a missing field", () => {
    const { modelStated: _, ...missing } = stated;
    expect(normalize({ lines: [missing] }, modelIds)).toEqual(invalid);
  });

  it("rejects more than 10 lines", () => {
    const raw = { lines: Array.from({ length: 11 }, () => stated) };
    expect(normalize(raw, modelIds)).toEqual(invalid);
  });

  it.each([
    ["a string", "40k chats a month"],
    ["null", null],
    ["an array", [stated]],
  ])("rejects %s", (_, raw) => {
    expect(normalize(raw, modelIds)).toEqual(invalid);
  });

  it("reports no workload when the model found none", () => {
    expect(normalize({ lines: [] }, modelIds)).toEqual({
      ok: false,
      reason: "no_workload",
    });
  });
});
