import { describe, expect, test, vi } from "vitest";
import { saveLeadWith } from "@/server/leads";
import { emailProblem, leadFrom, leadOutcome } from "./leadOutcome";

// saveLeadWith is used end to end below; its server modules are stubbed.
vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  db: () => {
    throw new Error("tests must not touch the database");
  },
}));

const SUCCESS =
  "Saved. We are emailing you the link now. If it does not arrive, this page's address is your report, so keep it.";

describe("leadOutcome: what the form shows for an answer", () => {
  test("every success shows the one sentence, whatever happened to the email", async () => {
    await expect(leadOutcome(async () => ({ ok: true }))).resolves.toEqual({
      kind: "success",
      message: SUCCESS,
    });
  });

  test.each([
    ["invalid", "Check the fields and try again."],
    ["rate_limited", "Too many attempts from this network"],
    ["server", "Something went wrong on our side"],
  ] as const)("%s shows its message in the alert, which takes focus", async (error, phrase) => {
    const outcome = await leadOutcome(async () => ({ ok: false, error }));
    expect(outcome).toMatchObject({ kind: "error", focus: "alert" });
    expect(outcome.message).toContain(phrase);
  });

  test("a call that throws (offline, request failed) is the server case", async () => {
    const thrown = await leadOutcome(() =>
      Promise.reject(new Error("offline")),
    );
    const server = await leadOutcome(async () => ({
      ok: false,
      error: "server",
    }));
    expect(thrown).toEqual(server);
  });

  test("a bad email is caught before any request, focusing the email field", () => {
    expect(emailProblem("not-an-email")).toEqual({
      kind: "error",
      message: "Enter a valid email address",
      focus: "email",
    });
    expect(emailProblem("")).not.toBeNull();
    expect(emailProblem("ana@example.com")).toBeNull();
  });
});

const formOf = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};
const context = {
  reportId: "abcdefghijkl",
  kind: "save_report",
  wantsCall: false,
} as const;

describe("leadFrom: the submitted form as the action's input", () => {
  test("maps every field, and the honeypot input rs_extra arrives as website", () => {
    const lead = leadFrom(
      formOf({
        email: "  ana@example.com ",
        company: "Acme",
        role: "CTO",
        spendBand: "1k-10k",
        rs_extra: "spam.example",
        website: "ignored: not the honeypot's input",
      }),
      { ...context, wantsCall: true },
    );
    expect(lead).toEqual({
      email: "ana@example.com",
      company: "Acme",
      role: "CTO",
      spendBand: "1k-10k",
      kind: "save_report",
      wantsCall: true,
      reportId: "abcdefghijkl",
      website: "spam.example",
    });
  });

  test('"Prefer not to say" sends no spend band', () => {
    expect(
      leadFrom(formOf({ email: "ana@example.com", spendBand: "" }), context),
    ).toHaveProperty("spendBand", undefined);
  });

  // End to end through the real saveLeadWith: a filled rs_extra input is a
  // honeypot hit (the success answer, nothing stored, nothing deferred).
  test.each([
    ["filled", "spam.example", false],
    ["empty", "", true],
  ])("a form with an %s rs_extra, through saveLeadWith", async (_, extra, stored) => {
    const save = vi.fn(async () => {});
    const defer = vi.fn();
    const answer = await saveLeadWith(
      leadFrom(formOf({ email: "ana@example.com", rs_extra: extra }), context),
      {
        store: {
          save,
          unsentId: async () => null,
          markEmailed: async () => {},
        },
        allow: async () => true,
        reportExists: async () => true,
        allowEmailFromClient: async () => true,
        allowEmailTo: async () => true,
        sendEmail: async () => true,
        defer,
      },
    );
    expect(answer).toEqual({ ok: true });
    expect(save).toHaveBeenCalledTimes(stored ? 1 : 0);
    expect(defer).toHaveBeenCalledTimes(stored ? 1 : 0);
  });
});
