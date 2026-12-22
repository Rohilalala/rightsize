import { describe, expect, test, vi } from "vitest";
import { LEAD_LIMITS } from "@/schema/leadLimits";
import { leadSchema } from "@/schema/workload";
import { saveLeadWith } from "@/server/leads";
import { CALL_SAVED, emailProblem, leadFrom, leadOutcome } from "./leadOutcome";

// saveLeadWith is used end to end below; its server modules are stubbed.
vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  db: () => {
    throw new Error("tests must not touch the database");
  },
}));

const SUCCESS =
  "Saved. We will try to email you the link. This page's address is your report, so keep it.";

describe("leadOutcome: what the form shows for an answer", () => {
  test("every success shows the one sentence, whatever happened to the email", async () => {
    await expect(leadOutcome(async () => ({ ok: true }))).resolves.toEqual({
      kind: "success",
      message: SUCCESS,
    });
  });

  test.each([
    ["rate_limited", "Too many attempts from this network"],
    ["server", "Something went wrong on our side"],
  ] as const)("%s shows its message in the alert, which takes focus", async (error, phrase) => {
    const outcome = await leadOutcome(async () => ({ ok: false, error }));
    expect(outcome).toMatchObject({ kind: "error", focus: "alert" });
    expect(outcome.message).toContain(phrase);
  });

  test("an address only the server refuses is the email field's error", async () => {
    await expect(
      leadOutcome(async () => ({ ok: false, error: "invalid" })),
    ).resolves.toEqual({
      kind: "error",
      message: "Enter a valid email address",
      focus: "email",
    });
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

// The browser's check is plain code (no zod on the report page). It may be
// looser than the server's schema, never stricter: an address the schema
// accepts must never be turned away in the browser.
describe("emailProblem against the real lead schema", () => {
  const atLimit = (n: number) => {
    const domain = "@example.com";
    return `${"a".repeat(n - domain.length)}${domain}`;
  };
  const addresses = [
    "ana@example.com",
    "Ana.Lopez@Example.COM",
    "first.last+tag@sub.example.co.uk",
    "user_name-1@example.io",
    "o'neil@example.com",
    "a@b.co",
    "a@example.com",
    "ana@my-company.com",
    "ana@123.example.com",
    "x@example.museum",
    "1234567890@example.com",
    atLimit(LEAD_LIMITS.email),
    atLimit(LEAD_LIMITS.email + 1),
    "",
    "   ",
    "not-an-email",
    "a@b",
    "@example.com",
    "ana@",
    "ana@example.",
    "ana@.com",
    "ana @example.com",
    "ana@exa mple.com",
    "ana@@example.com",
    "a@b@example.com",
    "ana.@example.com",
    "ana..lopez@example.com",
    "ana@example.c",
    "ana@-example.com",
    "\tana@example.com",
  ];

  test.each(addresses)("never stricter than the schema: %j", (address) => {
    const schema = leadSchema.shape.email.safeParse(address).success;
    const browser = emailProblem(address) === null;
    if (schema) expect(browser).toBe(true);
  });

  test("still turns away the plainly wrong", () => {
    for (const address of [
      "",
      "   ",
      "not-an-email",
      "a@b",
      "@example.com",
      "ana@",
      "ana @example.com",
      "ana@@example.com",
      "a@b@example.com",
      atLimit(LEAD_LIMITS.email + 1),
    ])
      expect(emailProblem(address)).not.toBeNull();
  });

  test("uses the schema's own length limit", () => {
    expect(
      leadSchema.shape.email.safeParse(atLimit(LEAD_LIMITS.email)).success,
    ).toBe(true);
    expect(
      leadSchema.shape.email.safeParse(atLimit(LEAD_LIMITS.email + 1)).success,
    ).toBe(false);
    expect(emailProblem(atLimit(LEAD_LIMITS.email))).toBeNull();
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

// Shown under the success message after a call request when no meeting link
// is set. Nothing about the call is sent: server/leads.ts stores wants_call
// only. The report link email above it is sent, so the sentence is scoped.
test("a call request without a meeting link says it is stored for a person to follow up", () => {
  expect(CALL_SAVED).toBe(
    "Your call request is saved with your email. A person at Meterline follows up by email; nothing about the call is sent automatically.",
  );
});
