import { describe, expect, it } from "vitest";
import { MESSAGES, reportOutcome } from "./outcome";

const codes = ["invalid", "rate_limited", "server"] as const;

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

  it.each(codes)("maps the %s error to its message", (error) => {
    expect(reportOutcome({ ok: false, error })).toEqual({
      message: MESSAGES[error],
    });
  });

  it.each([
    ["a network failure", new TypeError("Failed to fetch")],
    ["a thrown non-error", "boom"],
    ["nothing at all", undefined],
  ])("shows the server message for %s", (_, thrown) => {
    expect(reportOutcome({ thrown })).toEqual({ message: MESSAGES.server });
  });
});
