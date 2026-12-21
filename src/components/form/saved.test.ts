import { describe, expect, it } from "vitest";
import { emptyDraft, emptyLine, setTask } from "./draft";
import { parseSaved, serialize } from "./saved";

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
