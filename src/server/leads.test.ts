import { createHash } from "node:crypto";
import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { PostgresError } from "postgres";
import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db/client";
import { leads } from "@/server/db/schema";
import {
  type LeadStore,
  leadStore,
  type SaveLeadDeps,
  type StoredLead,
  saveLeadWith,
} from "@/server/leads";
import { checkEmailWith, type Limiter } from "@/server/ratelimit";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// The real database client never loads: a test hands in a fake for one call.
vi.mock("@/server/db/client", () => ({
  db: vi.fn(() => {
    throw new Error("tests must not touch the database");
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const REPORT = "abcdefghijkl"; // a well-formed report ID that exists
const OTHER = "zzzzzzzzzzzz"; // well-formed, but no such report
const SECOND = "mnopqrstuvwx"; // another report that exists

const input = {
  email: "ana@example.com",
  kind: "save_report",
  wantsCall: false,
  reportId: REPORT,
  website: "",
};

// In memory, with the same unique key as the `leads` table.
function memoryStore() {
  const rows: StoredLead[] = [];
  const store: LeadStore = {
    save: vi.fn(async (lead: StoredLead) => {
      const same = (r: StoredLead) =>
        r.reportId === lead.reportId &&
        r.email === lead.email &&
        r.kind === lead.kind;
      if (rows.some(same)) return "exists" as const;
      rows.push(lead);
      return "created" as const;
    }),
  };
  return { rows, store };
}

function setup(over: Partial<SaveLeadDeps> = {}) {
  const { rows, store } = memoryStore();
  const deps = {
    store,
    allow: vi.fn(async () => true),
    reportExists: vi.fn(async (id: string) => id === REPORT || id === SECOND),
    allowEmail: vi.fn(async (_to: string) => true),
    sendEmail: vi.fn(async () => true),
    ...over,
  };
  return { rows, deps, save: (x: unknown) => saveLeadWith(x, deps) };
}

test("a refused rate limit answers rate_limited and nothing else runs", async () => {
  const { rows, deps, save } = setup({ allow: vi.fn(async () => false) });
  await expect(save(input)).resolves.toEqual({
    ok: false,
    error: "rate_limited",
  });
  expect(deps.reportExists).not.toHaveBeenCalled();
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(deps.allowEmail).not.toHaveBeenCalled();
  expect(deps.sendEmail).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test.each([
  ["a valid lead", input],
  ["an otherwise invalid lead", { ...input, email: "nope", reportId: "x" }],
])("a filled honeypot on %s looks like success and does nothing", async (_, lead) => {
  const { rows, deps, save } = setup();
  await expect(save({ ...lead, website: "spam.example" })).resolves.toEqual({
    ok: true,
    emailed: false,
  });
  expect(deps.reportExists).not.toHaveBeenCalled();
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(deps.sendEmail).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test.each([
  ["a bad email", { ...input, email: "not-an-email" }],
  ["an empty email", { ...input, email: "   " }],
  ["a missing kind", { ...input, kind: undefined }],
  ["no honeypot field", { ...input, website: undefined }],
  ["a non-object", "ana@example.com"],
  ["null", null],
])("%s is invalid and nothing is stored", async (_, lead) => {
  const { rows, deps, save } = setup();
  await expect(save(lead)).resolves.toEqual({ ok: false, error: "invalid" });
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(deps.sendEmail).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test("an unknown report ID is invalid and nothing is stored", async () => {
  const { rows, deps, save } = setup();
  await expect(save({ ...input, reportId: OTHER })).resolves.toEqual({
    ok: false,
    error: "invalid",
  });
  expect(deps.reportExists).toHaveBeenCalledWith(OTHER);
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test.each([
  "../../etc/pw",
  "abc",
  "abcdefghijklm",
])("a malformed report ID %j is invalid without a lookup", async (reportId) => {
  const { rows, deps, save } = setup();
  await expect(save({ ...input, reportId })).resolves.toEqual({
    ok: false,
    error: "invalid",
  });
  expect(deps.reportExists).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test("a first submission is stored once and emailed once", async () => {
  const { rows, deps, save } = setup();
  await expect(save({ ...input, wantsCall: true })).resolves.toEqual({
    ok: true,
    emailed: true,
  });
  expect(rows).toEqual([
    {
      email: "ana@example.com",
      kind: "save_report",
      wantsCall: true,
      reportId: REPORT,
    },
  ]);
  expect(deps.sendEmail).toHaveBeenCalledOnce();
  expect(deps.sendEmail).toHaveBeenCalledWith(
    "ana@example.com",
    REPORT,
    "save_report",
  );
});

test("the same lead again is not stored, limited or emailed a second time", async () => {
  const { rows, deps, save } = setup();
  await save(input);
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows).toHaveLength(1);
  expect(deps.store.save).toHaveBeenCalledTimes(2);
  expect(deps.allowEmail).toHaveBeenCalledOnce();
  expect(deps.sendEmail).toHaveBeenCalledOnce();
});

test("the email is sent only after the lead is saved and the send limits allow it", async () => {
  const steps: string[] = [];
  const { store } = memoryStore();
  const { save } = setup({
    store: {
      save: async (lead) => {
        steps.push("save");
        return store.save(lead);
      },
    },
    allowEmail: async (to) => {
      steps.push(`allow ${to}`);
      return true;
    },
    sendEmail: async () => {
      steps.push("send");
      return true;
    },
  });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: true });
  expect(steps).toEqual(["save", "allow ana@example.com", "send"]);
});

test("a refused send limit keeps the lead and sends nothing", async () => {
  const { rows, deps, save } = setup({ allowEmail: vi.fn(async () => false) });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows).toHaveLength(1);
  expect(deps.sendEmail).not.toHaveBeenCalled();
});

test("a failing send limit keeps the lead and sends nothing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, deps, save } = setup({
    allowEmail: vi.fn(() => Promise.reject(new Error("redis down"))),
  });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows).toHaveLength(1);
  expect(deps.sendEmail).not.toHaveBeenCalled();
});

test("one address in any letter case is one lead per report", async () => {
  const { rows, deps, save } = setup();
  await save({ ...input, email: "User@Example.com" });
  await expect(save({ ...input, email: "user@example.COM" })).resolves.toEqual({
    ok: true,
    emailed: false,
  });
  expect(rows.map((r) => r.email)).toEqual(["user@example.com"]);
  expect(deps.sendEmail).toHaveBeenCalledOnce();
});

test("one address in any letter case, on two reports, is one recipient key", async () => {
  const keys: string[] = [];
  const recorder: Limiter = {
    limit: async (key) => {
      keys.push(key);
      return { success: true };
    },
  };
  const ok: Limiter = { limit: async () => ({ success: true }) };
  const spies = spyAllConsole();
  const { rows, save } = setup({
    allowEmail: (to) =>
      checkEmailWith(to, { email_to: [recorder], email_all: [ok] }),
  });
  await save({ ...input, email: "Secret.Person@Example.COM" });
  await save({
    ...input,
    email: "secret.person@example.com",
    reportId: SECOND,
  });
  expect(rows).toHaveLength(2);
  const digest = createHash("sha256")
    .update("secret.person@example.com")
    .digest("hex");
  expect(keys).toEqual([`email_to:${digest}`, `email_to:${digest}`]);
  expect(digest).toMatch(/^[0-9a-f]{64}$/);
  expect(keys.join(" ")).not.toContain("secret.person");
  const logged = inspect(
    spies.map((s) => s.mock.calls),
    { depth: null },
  );
  expect(logged.toLowerCase()).not.toContain("secret.person");
});

test("the same email with the other kind is a different lead", async () => {
  const { rows, deps, save } = setup();
  await save(input);
  await expect(save({ ...input, kind: "price_alert" })).resolves.toEqual({
    ok: true,
    emailed: true,
  });
  expect(rows.map((r) => r.kind)).toEqual(["save_report", "price_alert"]);
  expect(deps.sendEmail).toHaveBeenCalledTimes(2);
  expect(deps.sendEmail).toHaveBeenLastCalledWith(
    "ana@example.com",
    REPORT,
    "price_alert",
  );
});

test("a store failure is a server error and no email is sent", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { deps, save } = setup({
    store: { save: vi.fn(() => Promise.reject(new Error("boom"))) },
  });
  await expect(save(input)).resolves.toEqual({ ok: false, error: "server" });
  expect(deps.sendEmail).not.toHaveBeenCalled();
});

test("a failing report lookup is a server error and nothing is stored", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, save } = setup({
    reportExists: vi.fn(() => Promise.reject(new Error("boom"))),
  });
  await expect(save(input)).resolves.toEqual({ ok: false, error: "server" });
  expect(rows).toEqual([]);
});

test("an email that is not sent keeps the lead and still answers ok", async () => {
  const { rows, save } = setup({ sendEmail: vi.fn(async () => false) });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows).toHaveLength(1);
});

test("an email that throws keeps the lead and still answers ok", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, save } = setup({
    sendEmail: vi.fn(() => Promise.reject(new Error("boom"))),
  });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows).toHaveLength(1);
});

test("surrounding spaces are trimmed and the whole email is lower-cased", async () => {
  const { rows, deps, save } = setup();
  await save({
    ...input,
    email: "  User@Example.COM \n",
    company: "  Acme  ",
    role: "\tCTO ",
  });
  expect(rows[0]).toMatchObject({
    email: "user@example.com",
    company: "Acme",
    role: "CTO",
  });
  expect(deps.sendEmail).toHaveBeenCalledWith(
    "user@example.com",
    REPORT,
    "save_report",
  );
});

test("empty optional text becomes absent", async () => {
  const { rows, save } = setup();
  await save({ ...input, company: "", role: "   " });
  // Undefined, which Drizzle writes as the column default (NULL).
  expect(rows[0]?.company).toBeUndefined();
  expect(rows[0]?.role).toBeUndefined();
  expect(rows[0]).not.toHaveProperty("website");
});

test("a spend band is kept", async () => {
  const { rows, save } = setup();
  await save({ ...input, spendBand: "10k-50k" });
  expect(rows[0]).toHaveProperty("spendBand", "10k-50k");
});

test.each([
  ["a control character in company", { company: "Ac\u0007me" }],
  ["a lone surrogate in company", { company: "Acme\uD800" }],
  ["a control character in role", { role: "C\u0000TO" }],
  ["a lone surrogate in role", { role: "\uDC00CTO" }],
  ["an unknown spend band", { spendBand: "lots" }],
])("%s is invalid", async (_, extra) => {
  const { rows, save } = setup();
  await expect(save({ ...input, ...extra })).resolves.toEqual({
    ok: false,
    error: "invalid",
  });
  expect(rows).toEqual([]);
});

test.each([
  "Société Générale",
  "株式会社テスト",
  "ग्राहक सहायता",
  "Acme 🚀",
])("the company %j is accepted as typed", async (company) => {
  const { rows, save } = setup();
  await expect(save({ ...input, company })).resolves.toEqual({
    ok: true,
    emailed: true,
  });
  expect(rows[0]).toHaveProperty("company", company);
});

// Recognisable strings that must never reach a log line.
const EMAIL = "secret.person@example.com";
const COMPANY = "Zanzibar Widgets 7f3a";
function spyAllConsole() {
  return (["error", "warn", "log", "info", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
}
function carrying() {
  const e = new Error(`failed for ${EMAIL} at ${COMPANY}`);
  e.name = EMAIL; // even the name is untrusted
  return Object.assign(e, { detail: COMPANY, cause: new Error(EMAIL) });
}

test("no log line holds the email or company when the store fails", async () => {
  const spies = spyAllConsole();
  const { save } = setup({ store: { save: () => Promise.reject(carrying()) } });
  await save({ ...input, email: EMAIL, company: COMPANY });
  const logged = inspect(
    spies.map((s) => s.mock.calls),
    { showHidden: true, depth: null },
  );
  expect(logged).not.toContain(EMAIL);
  expect(logged).not.toContain(COMPANY);
  expect(spies[0]).toHaveBeenCalled(); // the failure itself is logged
});

test("no log line holds the email or company when the send limit fails", async () => {
  const spies = spyAllConsole();
  const { save } = setup({ allowEmail: () => Promise.reject(carrying()) });
  await save({ ...input, email: EMAIL, company: COMPANY });
  const logged = inspect(
    spies.map((s) => s.mock.calls),
    { showHidden: true, depth: null },
  );
  expect(logged).not.toContain(EMAIL);
  expect(logged).not.toContain(COMPANY);
});

test("no log line holds the email or company when the email fails", async () => {
  const spies = spyAllConsole();
  const { save } = setup({ sendEmail: () => Promise.reject(carrying()) });
  await save({ ...input, email: EMAIL, company: COMPANY });
  const logged = inspect(
    spies.map((s) => s.mock.calls),
    { showHidden: true, depth: null },
  );
  expect(logged).not.toContain(EMAIL);
  expect(logged).not.toContain(COMPANY);
});

// The real store, with the query builder faked one call at a time.
const lead: StoredLead = {
  email: EMAIL,
  company: COMPANY,
  kind: "price_alert",
  wantsCall: false,
  reportId: REPORT,
};
interface FakeQuery {
  insert(...args: unknown[]): FakeQuery;
  values(...args: unknown[]): FakeQuery;
  onConflictDoNothing(...args: unknown[]): FakeQuery;
  returning(...args: unknown[]): Promise<unknown>;
}
function fakeDb(result: Promise<unknown>) {
  const calls: Record<string, unknown[]> = {};
  const step =
    <T>(name: string, next: () => T) =>
    (...args: unknown[]) => {
      calls[name] = args;
      return next();
    };
  const q: FakeQuery = {
    insert: step("insert", () => q),
    values: step("values", () => q),
    onConflictDoNothing: step("onConflictDoNothing", () => q),
    returning: step("returning", () => result),
  };
  return { calls, db: q as unknown as ReturnType<typeof db> };
}

test("the real store inserts once, doing nothing on the unique index", async () => {
  const fake = fakeDb(Promise.resolve([{ id: "uuid-1" }]));
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await expect(leadStore.save(lead)).resolves.toBe("created");
  expect(fake.calls.insert).toEqual([leads]);
  expect(fake.calls.values).toEqual([lead]);
  expect(fake.calls.onConflictDoNothing).toEqual([
    { target: [leads.reportId, leads.email, leads.kind] },
  ]);
});

test("the real store reports exists when no row was inserted", async () => {
  vi.mocked(db).mockReturnValueOnce(fakeDb(Promise.resolve([])).db);
  await expect(leadStore.save(lead)).resolves.toBe("exists");
});

test("a failing real save throws a fixed error and logs only name and SQLSTATE", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const raw = new DrizzleQueryError(
    `insert into "leads" ... -- ${EMAIL}`,
    [REPORT, EMAIL, COMPANY],
    new PostgresError({ code: "23503", message: `boom ${EMAIL} ${COMPANY}` }),
  );
  vi.mocked(db).mockReturnValueOnce(fakeDb(Promise.reject(raw)).db);
  let thrown: unknown;
  try {
    await leadStore.save(lead);
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toEqual(new Error("Lead store save failed"));
  expect(thrown).not.toHaveProperty("cause");
  const seen = inspect([thrown, log.mock.calls], {
    showHidden: true,
    depth: null,
  });
  expect(seen).not.toContain(EMAIL);
  expect(seen).not.toContain(COMPANY);
  expect(log).toHaveBeenCalledWith("Lead store save failed", {
    name: "Error",
    code: "23503",
  });
});

test("creating the database client inside save cannot leak either", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The default mock of db() throws, as a bad DATABASE_URL would.
  await expect(leadStore.save(lead)).rejects.toEqual(
    new Error("Lead store save failed"),
  );
});
