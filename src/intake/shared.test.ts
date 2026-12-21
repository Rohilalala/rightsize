import { describe, expect, it } from "vitest";
import { emptyLine } from "@/components/form/draft";
import {
  INTAKE_FAILURES,
  INTAKE_MESSAGES,
  type IntakeFailure,
  readIntakeResponse,
} from "./shared";

describe("INTAKE_MESSAGES", () => {
  it("has one plain message for every failure, and nothing else", () => {
    expect(Object.keys(INTAKE_MESSAGES).sort()).toEqual(
      [...INTAKE_FAILURES].sort(),
    );
    for (const reason of INTAKE_FAILURES) {
      expect(INTAKE_MESSAGES[reason].length).toBeGreaterThan(20);
    }
  });

  it("lists the nine failures the endpoint can answer", () => {
    expect(INTAKE_FAILURES).toEqual([
      "empty",
      "too_long",
      "rate_limited",
      "disabled",
      "timeout",
      "budget_reached",
      "gateway_error",
      "invalid_output",
      "no_workload",
    ] satisfies IntakeFailure[]);
  });
});

describe("readIntakeResponse", () => {
  const line = emptyLine("a");

  it("accepts a success with valid draft lines", () => {
    expect(readIntakeResponse({ ok: true, lines: [line] })).toEqual({
      ok: true,
      lines: [line],
    });
  });

  it.each(INTAKE_FAILURES)("passes the failure %s through", (reason) => {
    expect(readIntakeResponse({ ok: false, reason })).toEqual({
      ok: false,
      reason,
    });
  });

  it.each([
    ["null (a body that was not JSON)", null],
    ["an HTML error page", "<html>504</html>"],
    ["an unknown reason", { ok: false, reason: "on_fire" }],
    ["no lines", { ok: true, lines: [] }],
    ["an invalid line", { ok: true, lines: [{ ...line, inputTokens: -1 }] }],
    ["eleven lines", { ok: true, lines: Array(11).fill(line) }],
  ])("reads %s as gateway_error", (_, body) => {
    expect(readIntakeResponse(body)).toEqual({
      ok: false,
      reason: "gateway_error",
    });
  });
});
