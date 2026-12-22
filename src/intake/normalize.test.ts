import { describe, expect, it } from "vitest";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-22";
import {
  type DraftLine,
  draftWorkloadSchema,
  LIMITS,
  lineSchema,
} from "@/schema/workload";
import text from "./fixtures/descriptions.json";
import filledFromTable from "./fixtures/filled-from-table.json";
import fullyStated from "./fixtures/fully-stated.json";
import smuggledKeys from "./fixtures/smuggled-keys.json";
import supportBot from "./fixtures/support-bot.json";
import unknownModel from "./fixtures/unknown-model.json";
import vagueModel from "./fixtures/vague-model.json";
import { namedModels } from "./grounding";
import { CAN_WAIT_SHARE, normalize, SHARED_PREFIX_SHARE } from "./normalize";
import { readIntakeResponse } from "./shared";

const modelIds = snapshot.models.map((m) => m.id);
const fieldOrder = lineSchema.keyof().options;
const invalid = { ok: false, reason: "invalid_output" };

// Every ok result must load into the form as it is.
function draftLines(raw: unknown, description: string): DraftLine[] {
  const result = normalize(raw, modelIds, description);
  if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
  expect(draftWorkloadSchema.safeParse({ lines: result.lines }).success).toBe(
    true,
  );
  for (const line of result.lines) expect(line.id).toMatch(/^[0-9a-f-]{32,}$/);
  expect(new Set(result.lines.map((l) => l.id)).size).toBe(result.lines.length);
  for (const { inferred } of result.lines) {
    expect(inferred).toEqual(fieldOrder.filter((k) => inferred.includes(k)));
  }
  return result.lines;
}

const stated = fullyStated.lines[0];
const statedText = text["fully-stated"];

describe("share defaults", () => {
  it("are the documented values", () => {
    expect(SHARED_PREFIX_SHARE).toBe(0.6);
    expect(CAN_WAIT_SHARE).toBe(1);
  });
});

describe("normalize: valid output", () => {
  it("turns the support-bot description into two draft lines, marking every unstated value", () => {
    const [bot, tagging] = draftLines(supportBot, text["support-bot"]);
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
        "inputTokens",
        "outputTokens",
        "quality",
        "cachedPrefixShare",
        "batchableShare",
      ],
    });
    expect(tagging).toEqual({
      id: tagging.id,
      label: "Nightly job that tags tickets",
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
        "inputTokens",
        "outputTokens",
        "quality",
        "cachedPrefixShare",
        "batchableShare",
      ],
    });
  });

  it("marks nothing when every value was stated", () => {
    const [line] = draftLines(fullyStated, text["fully-stated"]);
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
    const lines = draftLines(unknownModel, text["unknown-model"]);
    expect(lines.map((l) => [l.modelId, l.inferred])).toEqual([
      [null, []],
      [null, []],
    ]);
  });

  it("keeps a known model the user did not name exactly, and marks it", () => {
    const [line] = draftLines(vagueModel, text["vague-model"]);
    expect(line.modelId).toBe("claude-sonnet-5-5");
    expect(line.inferred).toEqual(["modelId"]);
  });

  it("fills missing token counts from the table for the line's task and length hint", () => {
    const [noTask, summary] = draftLines(
      filledFromTable,
      text["filled-from-table"],
    );
    // task null → chat; promptLength "long" → chat's long input default
    expect(noTask).toMatchObject({
      task: "chat",
      inputTokens: 4_000,
      outputTokens: 400,
      inferred: ["inputTokens", "outputTokens", "task"],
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
    const [line] = draftLines(smuggledKeys, text["smuggled-keys"]);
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
        "inputTokens",
        "outputTokens",
        "task",
        "quality",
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
    const [line] = draftLines(
      raw,
      "40k requests a month, 12k tokens in, 900 out",
    );
    expect(line.requestsPerMonth).toBe(requests);
    expect(line.inferred).toEqual(inferred);
  });
});

describe("normalize: numbers checked against the description", () => {
  const noTokens = "We review 25,000 contracts a month with Claude Sonnet 5.5.";
  const noVolume =
    "Contract review on Claude Sonnet 5.5, 12k tokens in, 900 out.";

  it("keeps but marks token counts the description does not contain", () => {
    const [line] = draftLines(fullyStated, noTokens);
    expect(line).toMatchObject({ inputTokens: 12_000, outputTokens: 900 });
    expect(line.inferred).toEqual(["inputTokens", "outputTokens"]);
  });

  it("does not mark token counts the description contains", () => {
    expect(draftLines(fullyStated, statedText)[0].inferred).toEqual([]);
  });

  it("marks a volume flagged as not assumed that the description does not contain", () => {
    const [line] = draftLines(fullyStated, noVolume);
    expect(line.requestsPerMonth).toBe(25_000);
    expect(line.inferred).toEqual(["requestsPerMonth"]);
  });
});

describe("normalize: token counts must be written in the description", () => {
  const team =
    "Our 5-person team uses Claude Sonnet 4.6 for 3,000 code reviews a month, 2 or 3 calls per review.";
  const staff =
    "250 employees use GPT-4o mini, about 10 questions per person per day.";
  const withInput = (n: number, description: string) =>
    draftLines({ lines: [{ ...stated, inputTokens: n }] }, description)[0];

  it.each([
    [team, 150],
    [team, 300],
    [team, 1_000],
    [team, 1_200],
    [staff, 150],
    [staff, 300],
    [staff, 1_000],
    [staff, 1_200],
    ["We moved off GPT-4", 4],
    ["We moved off GPT-4", 120],
    ["We moved off GPT-4", 4_000],
  ])("%j marks an inputTokens of %i", (description, n) => {
    const line = withInput(n, description);
    expect(line.inputTokens).toBe(n);
    expect(line.inferred).toContain("inputTokens");
  });

  it.each([
    [team, 3_000],
    ["about 2k tokens of context", 2_000],
    ["between 1,000 and 2,000 tokens", 1_500],
  ])("%j does not mark an inputTokens of %i", (description, n) => {
    expect(withInput(n, description).inferred).not.toContain("inputTokens");
  });

  it("keeps inferred in field order when one token count is untraced and the other filled", () => {
    const raw = {
      lines: [{ ...stated, inputTokens: 12_345, outputTokens: null }],
    };
    expect(draftLines(raw, statedText)[0].inferred).toEqual([
      "inputTokens",
      "outputTokens",
    ]);
  });

  it("traces a volume through the allowed arithmetic, not only as written", () => {
    const raw = {
      lines: [{ ...stated, requestsPerMonth: 90_000, volumeAssumed: false }],
    };
    const description = "3,000 API calls a day, 12k tokens in, 900 out";
    expect(draftLines(raw, description)[0].inferred).toEqual([]);
  });

  it("traces a yearly volume divided by 12, marking only the assumption", () => {
    const raw = {
      lines: [{ ...stated, requestsPerMonth: 41_667, volumeAssumed: true }],
    };
    const description = "500k requests a year, 12k tokens in, 900 out";
    expect(draftLines(raw, description)[0].inferred).toEqual([
      "requestsPerMonth",
    ]);
  });
});

describe("normalize: models and limits", () => {
  it("matches a model ID regardless of case and stores the catalogue's ID", () => {
    const raw = { lines: [{ ...stated, modelId: "qwen/qwen3.5-9b" }] };
    const [line] = draftLines(raw, statedText);
    expect(line.modelId).toBe("Qwen/Qwen3.5-9B");
    expect(line.inferred).toEqual([]);
  });

  it("accepts token counts exactly at their limits", () => {
    const raw = {
      lines: [
        {
          ...stated,
          inputTokens: LIMITS.inputTokens,
          outputTokens: LIMITS.outputTokens,
        },
      ],
    };
    expect(draftLines(raw, statedText)[0]).toMatchObject({
      inputTokens: LIMITS.inputTokens,
      outputTokens: LIMITS.outputTokens,
    });
  });

  it("accepts exactly 10 lines", () => {
    const raw = { lines: Array.from({ length: 10 }, () => stated) };
    expect(draftLines(raw, statedText)).toHaveLength(10);
  });
});

describe("normalize: labels", () => {
  const labelled = (label: string | null) =>
    draftLines({ lines: [{ ...stated, label }] }, statedText)[0];

  it("uses an empty label when the model gave none", () => {
    expect(labelled(null).label).toBe("");
    expect(labelled(null).inferred).toEqual([]);
  });

  it("trims whitespace", () => {
    expect(labelled("  Support bot \n").label).toBe("Support bot");
  });

  it("never splits an emoji at the cut", () => {
    const label = `${"a".repeat(59)}😀`; // 61 UTF-16 units
    expect(labelled(label).label).toBe("a".repeat(59));
  });

  it.each([61, 250])("cuts a %i-character label to 60", (n) => {
    const long = "abcdefghij".repeat(30).slice(0, n);
    expect(labelled(long).label).toBe(long.slice(0, 60));
  });
});

describe("normalize: rejected output", () => {
  it.each([1e30, -5, 1.5])("rejects requestsPerMonth %s", (n) => {
    const raw = { lines: [{ ...stated, requestsPerMonth: n }] };
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it.each([
    ["inputTokens", LIMITS.inputTokens + 1],
    ["outputTokens", LIMITS.outputTokens + 1],
  ])("rejects %s one above its limit", (field, n) => {
    const raw = { lines: [{ ...stated, [field]: n }] };
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it("rejects a label over 300 characters", () => {
    const raw = { lines: [{ ...stated, label: "a".repeat(301) }] };
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it("rejects a task outside the six task types", () => {
    const raw = { lines: [{ ...stated, task: "translation" }] };
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it("rejects a line with a missing field", () => {
    const { modelStated: _, ...missing } = stated;
    expect(normalize({ lines: [missing] }, modelIds, "")).toEqual(invalid);
  });

  it("rejects more than 10 lines", () => {
    const raw = { lines: Array.from({ length: 11 }, () => stated) };
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it.each([
    ["a string", "40k chats a month"],
    ["null", null],
    ["an array", [stated]],
  ])("rejects %s", (_, raw) => {
    expect(normalize(raw, modelIds, "")).toEqual(invalid);
  });

  it("reports no workload when the model found none", () => {
    expect(normalize({ lines: [] }, modelIds, "")).toEqual({
      ok: false,
      reason: "no_workload",
    });
  });
});

describe("normalize: a quality given as an effort level", () => {
  const line = {
    label: "Bot",
    modelId: "gpt-6.2-sol",
    modelStated: true,
    requestsPerMonth: 5_000,
    volumeAssumed: false,
    inputTokens: null,
    outputTokens: null,
    promptLength: null,
    responseLength: null,
    task: "chat",
    quality: "frontier",
    hasLongSharedPrefix: null,
    canWait: null,
  };
  const ids = ["gpt-6.2-sol"];
  const inferred = (description: string) => {
    const r = normalize({ lines: [line] }, ids, description);
    return r.ok ? r.lines[0].inferred : [];
  };

  it("keeps the model's reading but marks it to be checked", () => {
    expect(inferred("5,000 requests a month, quality set to max")).toContain(
      "quality",
    );
    expect(inferred("5,000 requests a month at high effort")).toContain(
      "quality",
    );
  });
  it("leaves a stated requirement alone", () => {
    expect(
      inferred("5,000 requests a month, it needs the best model available"),
    ).not.toContain("quality");
  });
});

describe("normalize: a model the description does not name", () => {
  const catalogue = modelChoices(snapshot);
  const line = (modelId: string | null, modelStated = true) => ({
    ...stated,
    modelId,
    modelStated,
  });
  const read = (description: string, ...lines: unknown[]) => {
    const r = normalize(
      { lines },
      modelIds,
      description,
      namedModels(description, catalogue),
    );
    if (!r.ok) throw new Error(r.reason);
    return r.lines.map((l) => [l.modelId, l.inferred.includes("modelId")]);
  };

  it("is replaced by the one it can only be, and marked", () => {
    const text = "Tagging on Opus 5. Search runs on gpt-6.1 sol.";
    expect(read(text, line("claude-opus-5"), line("gpt-6.1-terra"))).toEqual([
      ["claude-opus-5", false],
      ["gpt-6.1-sol", true],
    ]);
  });

  it("is kept and marked when it could be more than one, or none", () => {
    expect(read("on GPT-5.5 or Opus 5", line("gpt-4o"))).toEqual([
      ["gpt-4o", true],
    ]);
    expect(read("on our usual model", line("gpt-4o"))).toEqual([
      ["gpt-4o", true],
    ]);
  });

  it("leaves named models, guesses and empty ones as they are", () => {
    expect(
      read(
        "gpt 5.5 for chat, something like it for tags, and a tool",
        line("gpt-5.5"),
        line("gpt-5.5", false),
        line(null, false),
      ),
    ).toEqual([
      ["gpt-5.5", false],
      ["gpt-5.5", true],
      [null, false],
    ]);
  });
});

// A label the browser's schema refuses would lose a result already paid for.
it.each([
  ["a line break", "Support\nbot", "Support bot"],
  ["control characters", "\u0000Support\t\u007f bot\r\n", "Support bot"],
  ["lone surrogates", "Support\ud800 bot\udc00", "Support bot"],
  ["an emoji", "Support bot \u{1F916}", "Support bot \u{1F916}"],
])("a label with %s still reaches the browser", (_, label, expected) => {
  const result = normalize(
    { lines: [{ ...stated, label }] },
    modelIds,
    statedText,
  );
  const read = readIntakeResponse(JSON.parse(JSON.stringify(result)));
  expect(read.ok && read.lines[0]?.label).toBe(expected);
});
