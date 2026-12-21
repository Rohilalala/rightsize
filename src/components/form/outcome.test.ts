import { describe, expect, it } from "vitest";
import { MESSAGES, reportOutcome } from "./outcome";

const codes = ["invalid", "rate_limited", "server"] as const;

// One phrase per code, written out here: a message that is emptied, reworded
// past recognition, or swapped with another code's fails.
const PHRASE = {
  invalid: "Check the fields",
  rate_limited: "Too many reports",
  server: "Something went wrong on our side",
} as const;

describe("MESSAGES", () => {
  it("has one plain message for every createReport error code, and no others", () => {
    expect(Object.keys(MESSAGES).sort()).toEqual([...codes].sort());
    for (const code of codes) expect(MESSAGES[code]).toMatch(/^[A-Z].+\.$/);
  });
});

describe("reportOutcome", () => {
  it("sends a created report to its public URL", () => {
    expect(reportOutcome({ ok: true, id: "abcDEF123_-x" })).toEqual({
      navigateTo: "/r/abcDEF123_-x",
    });
  });

  it.each(codes)("maps the %s error to its own message", (error) => {
    const out = reportOutcome({ ok: false, error });
    expect(out).toEqual({ message: expect.stringContaining(PHRASE[error]) });
    for (const other of codes)
      if (other !== error)
        expect(out).not.toEqual({
          message: expect.stringContaining(PHRASE[other]),
        });
  });

  it.each([
    ["a network failure", new TypeError("Failed to fetch")],
    ["a thrown non-error", "boom"],
    ["nothing at all", undefined],
  ])("shows the server message for %s", (_, thrown) => {
    expect(reportOutcome({ thrown })).toEqual({
      message: expect.stringContaining(PHRASE.server),
    });
  });
});
