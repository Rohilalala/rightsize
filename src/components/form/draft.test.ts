import { describe, expect, it } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-20";
import { type DraftWorkload, workloadSchema } from "@/schema/workload";
import {
  emptyDraft,
  emptyLine,
  modelChoices,
  setField,
  setTask,
  toWorkload,
} from "./draft";

const filled = (): DraftWorkload => ({
  lines: [
    {
      ...emptyLine(),
      label: "Support bot",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 120_000,
    },
  ],
});

describe("emptyLine", () => {
  it("has the documented defaults", () => {
    const line = emptyLine();
    expect(line.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(line).toEqual({
      id: line.id,
      label: "",
      modelId: null,
      requestsPerMonth: null,
      task: "chat",
      quality: "good_enough",
      inputTokens: 1_500,
      outputTokens: 400,
      cachedPrefixShare: 0,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
      inferred: ["inputTokens", "outputTokens"],
    });
  });
});

describe("setField", () => {
  it("sets the value and drops only that key from inferred", () => {
    const line = setField(emptyLine(), "inputTokens", 900);
    expect(line.inputTokens).toBe(900);
    expect(line.inferred).toEqual(["outputTokens"]);
  });
});

describe("setTask", () => {
  it("refreshes token counts that are still inferred", () => {
    const line = setTask(emptyLine(), "classification");
    expect(line.task).toBe("classification");
    expect(line.inputTokens).toBe(800);
    expect(line.outputTokens).toBe(50);
    expect(line.inferred).toEqual(["inputTokens", "outputTokens"]);
  });

  it("never overwrites a token count the user typed", () => {
    const typed = setField(
      setTask(emptyLine(), "classification"),
      "inputTokens",
      900,
    );
    const line = setTask(typed, "code");
    expect(line.inputTokens).toBe(900);
    expect(line.outputTokens).toBe(1_000);
  });
});

describe("toWorkload", () => {
  it("reports a missing model and request count on their fields", () => {
    const result = toWorkload(emptyDraft());
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors["lines.0.modelId"]).toBe("Choose a model");
    expect(result.errors["lines.0.requestsPerMonth"]).toBe(
      "Enter requests per month",
    );
  });

  it("treats an emptied token field as an error, not 0", () => {
    const draft = filled();
    draft.lines[0] = setField(draft.lines[0], "outputTokens", Number.NaN);
    const result = toWorkload(draft);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toEqual(["lines.0.outputTokens"]);
  });

  it("returns a valid workload without inferred marks", () => {
    const result = toWorkload(filled());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.workload.lines[0]).not.toHaveProperty("inferred");
    expect(workloadSchema.safeParse(result.workload).success).toBe(true);
  });
});

describe("modelChoices", () => {
  it("lists every model with a known provider label", () => {
    const choices = modelChoices(snapshot);
    expect(choices).toHaveLength(29);
    expect(choices.filter((c) => c.legacy)).toHaveLength(9);
    const labels = new Set(choices.map((c) => c.providerLabel));
    for (const label of labels) {
      expect([
        "OpenAI",
        "Anthropic",
        "Google",
        "Mistral",
        "DeepSeek",
        "Open-weight (Together)",
      ]).toContain(label);
    }
  });
});
