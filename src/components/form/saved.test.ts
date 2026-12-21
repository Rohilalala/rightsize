import { describe, expect, it } from "vitest";
import { emptyDraft, emptyLine, setTask } from "./draft";
import { forSave, parseSaved, serialize } from "./saved";

describe("parseSaved", () => {
  it("round-trips a saved draft", () => {
    const draft = emptyDraft();
    draft.lines.push({
      ...setTask(emptyLine(), "rag"),
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 5_000,
    });
    expect(parseSaved(serialize(draft))).toEqual(draft);
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["nothing saved", null],
    ["an outdated shape", '{"lines":[{"id":"x"}]}'],
  ])("starts empty on %s", (_, raw) => {
    const draft = parseSaved(raw);
    expect(draft.lines).toHaveLength(1);
    expect(draft.lines[0].modelId).toBeNull();
  });
});

describe("forSave", () => {
  const valid = (id: string, label: string) => ({
    ...emptyLine(id),
    label,
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 1_000,
  });
  const emptied = (id: string, label: string) => ({
    ...valid(id, label),
    outputTokens: Number.NaN,
  });

  it("keeps every line when all are valid", () => {
    const next = { lines: [valid("a", "A2"), valid("b", "B2")] };
    expect(forSave({ lines: [valid("a", "A1")] }, next)).toEqual(next);
  });

  it("keeps the previous version of an invalid line, and saves the others", () => {
    const previous = { lines: [valid("a", "A1"), valid("b", "B1")] };
    const next = { lines: [valid("a", "A2"), emptied("b", "B2")] };
    expect(forSave(previous, next)).toEqual({
      lines: [valid("a", "A2"), valid("b", "B1")],
    });
  });

  it("saves an empty line with the same id when there is no previous version", () => {
    const next = { lines: [valid("a", "A2"), emptied("new", "N")] };
    expect(forSave({ lines: [valid("a", "A1")] }, next)).toEqual({
      lines: [valid("a", "A2"), emptyLine("new")],
    });
  });

  it("drops a removed line", () => {
    const previous = { lines: [valid("a", "A1"), valid("b", "B1")] };
    const next = { lines: [valid("b", "B1")] };
    expect(forSave(previous, next)).toEqual(next);
  });
});
