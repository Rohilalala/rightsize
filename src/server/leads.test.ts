import { createHash } from "node:crypto";
import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { PostgresError } from "postgres";
import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db/client";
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
type Row = StoredLead & { id: string; emailedAt: Date | null };
function memoryStore() {
  const rows: Row[] = [];
  const store = {
    save: vi.fn(async (lead: StoredLead) => {
      let row = rows.find(
        (r) =>
          r.reportId === lead.reportId &&
          r.email === lead.email &&
          r.kind === lead.kind,
      );
      if (!row) {
        row = { ...lead, id: `lead-${rows.length + 1}`, emailedAt: null };
        rows.push(row);
      }
      return { id: row.id, emailed: row.emailedAt !== null };
    }),
    markEmailed: vi.fn(async (id: string) => {
      const row = rows.find((r) => r.id === id);
      if (row) row.emailedAt = new Date();
    }),
  } satisfies LeadStore;
  return { rows, store };
}
const failingStore = (error: unknown): LeadStore => ({
  save: () => Promise.reject(error),
  markEmailed: async () => {},
});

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
      id: "lead-1",
      email: "ana@example.com",
      kind: "save_report",
      wantsCall: true,
      reportId: REPORT,
      emailedAt: expect.any(Date),
    },
  ]);
  expect(deps.store.markEmailed).toHaveBeenCalledExactlyOnceWith("lead-1");
  expect(deps.sendEmail).toHaveBeenCalledOnce();
  expect(deps.sendEmail).toHaveBeenCalledWith(
    "ana@example.com",
    REPORT,
    "save_report",
  );
});

test("the same lead again is stored once and emailed once, answering like a first send", async () => {
  const { rows, deps, save } = setup();
  await save(input);
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: true });
  expect(rows).toHaveLength(1);
  expect(deps.store.save).toHaveBeenCalledTimes(2);
  expect(deps.allowEmail).toHaveBeenCalledTimes(2);
  expect(deps.sendEmail).toHaveBeenCalledOnce();
  expect(deps.store.markEmailed).toHaveBeenCalledOnce();
});

// The answer must not tell a stranger whether an address is already stored
// for a report: a new lead, one already emailed and one never emailed answer
// alike, and every one goes through the send limits.
test.each([
  [true, { ok: true, emailed: true }],
  [false, { ok: true, emailed: false }],
])("new, already-emailed and unemailed leads answer alike when the limits say %s", async (allowed, answer) => {
  const sends: Record<string, number> = {};
  for (const state of ["new", "emailed", "unemailed"] as const) {
    const { rows, deps, save } = setup({
      allowEmail: vi.fn(async () => allowed),
    });
    if (state !== "new")
      rows.push({
        email: "ana@example.com",
        kind: "save_report",
        wantsCall: false,
        reportId: REPORT,
        id: "lead-1",
        emailedAt: state === "emailed" ? new Date() : null,
      });
    await expect(save(input)).resolves.toEqual(answer);
    expect(deps.allowEmail).toHaveBeenCalledOnce();
    sends[state] = vi.mocked(deps.sendEmail).mock.calls.length;
  }
  expect(sends).toEqual({
    new: allowed ? 1 : 0,
    emailed: 0, // never a second email
    unemailed: allowed ? 1 : 0,
  });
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
      markEmailed: async (id) => {
        steps.push(`mark ${id}`);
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
  expect(steps).toEqual([
    "save",
    "allow ana@example.com",
    "send",
    "mark lead-1",
  ]);
});

test.each([
  ["refused by the send limits", { allowEmail: vi.fn(async () => false) }],
  [
    "failing in the send limits",
    { allowEmail: vi.fn(() => Promise.reject(new Error("x"))) },
  ],
  ["not accepted by the provider", { sendEmail: vi.fn(async () => false) }],
  [
    "throwing in the provider",
    { sendEmail: vi.fn(() => Promise.reject(new Error("x"))) },
  ],
])("an email %s leaves the lead unsent", async (_, over) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, deps, save } = setup(over);
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: false });
  expect(rows[0]?.emailedAt).toBeNull();
  expect(deps.store.markEmailed).not.toHaveBeenCalled();
});

test("a repeat of a lead whose email never went out tries again and records it", async () => {
  const sendEmail = vi.fn(async () => false);
  const { rows, deps, save } = setup({ sendEmail });
  await save(input);
  expect(rows[0]?.emailedAt).toBeNull();
  sendEmail.mockResolvedValue(true);
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: true });
  expect(rows).toHaveLength(1);
  expect(deps.allowEmail).toHaveBeenCalledTimes(2);
  expect(sendEmail).toHaveBeenCalledTimes(2);
  expect(deps.store.markEmailed).toHaveBeenCalledExactlyOnceWith("lead-1");
  expect(rows[0]?.emailedAt).toEqual(expect.any(Date));
});

test("a sent email still answers emailed when recording it fails, with its own log line", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { store } = memoryStore();
  const { save } = setup({
    store: { ...store, markEmailed: () => Promise.reject(new Error("db")) },
  });
  await expect(save(input)).resolves.toEqual({ ok: true, emailed: true });
  expect(log.mock.calls).toEqual([
    ["Report email sent but not recorded", { name: "Error" }],
  ]);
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
    emailed: true,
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
      checkEmailWith(to, "1.2.3.4", {
        email_ip: [ok],
        email_to: [recorder],
        email_all: [ok],
      }),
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
  const { deps, save } = setup({ store: failingStore(new Error("boom")) });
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
  const { save } = setup({ store: failingStore(carrying()) });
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
// A real Drizzle query builder (drizzle.mock(): no client) whose awaited
// queries are recorded as SQL and answered from `results`, in order.
function sqlDb(...results: Promise<unknown>[]) {
  const queries: { sql: string; params: unknown[] }[] = [];
  const wrap = <T extends object>(target: T): T =>
    new Proxy(target, {
      get(t, prop) {
        const value: unknown = Reflect.get(t, prop);
        if (prop === "then" && "toSQL" in t && typeof t.toSQL === "function") {
          queries.push(t.toSQL());
          const result = results.shift();
          return (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) =>
            Promise.resolve(result).then(ok, fail);
        }
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          const out: unknown = value.apply(t, args);
          return typeof out === "object" && out !== null ? wrap(out) : out;
        };
      },
    });
  return {
    queries,
    db: wrap(drizzle.mock()) as unknown as ReturnType<typeof db>,
  };
}

test("the real store inserts once, doing nothing on the unique index", async () => {
  const fake = sqlDb(Promise.resolve([{ id: "uuid-1" }]));
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await expect(leadStore.save(lead)).resolves.toEqual({
    id: "uuid-1",
    emailed: false,
  });
  expect(fake.queries).toEqual([
    {
      sql: 'insert into "leads" ("id", "report_id", "email", "company", "role", "spend_band", "kind", "wants_call", "created_at", "emailed_at") values (default, $1, $2, $3, default, default, $4, $5, default, default) on conflict ("report_id","email","kind") do nothing returning "id"',
      params: [REPORT, EMAIL, COMPANY, "price_alert", false],
    },
  ]);
});

test.each([
  [null, false],
  [new Date("2026-12-21T00:00:00Z"), true],
])("on a conflict the real store reads that one row (emailed_at %s)", async (emailedAt, emailed) => {
  const fake = sqlDb(
    Promise.resolve([]),
    Promise.resolve([{ id: "uuid-9", emailedAt }]),
  );
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await expect(leadStore.save(lead)).resolves.toEqual({
    id: "uuid-9",
    emailed,
  });
  expect(fake.queries[1]).toEqual({
    sql: 'select "id", "emailed_at" from "leads" where ("leads"."report_id" = $1 and "leads"."email" = $2 and "leads"."kind" = $3) limit $4',
    params: [REPORT, EMAIL, "price_alert", 1],
  });
});

test("the real store records a sent email on that one row only", async () => {
  const fake = sqlDb(Promise.resolve([]));
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await leadStore.markEmailed("uuid-1");
  expect(fake.queries).toEqual([
    {
      sql: 'update "leads" set "emailed_at" = now() where "leads"."id" = $1',
      params: ["uuid-1"],
    },
  ]);
});

test.each([
  ["save", () => leadStore.save(lead)],
  ["update", () => leadStore.markEmailed("uuid-1")],
])("a failing real %s throws a fixed error and logs only name and SQLSTATE", async (op, run) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const raw = new DrizzleQueryError(
    `insert into "leads" ... -- ${EMAIL}`,
    [REPORT, EMAIL, COMPANY],
    new PostgresError({ code: "23503", message: `boom ${EMAIL} ${COMPANY}` }),
  );
  vi.mocked(db).mockReturnValueOnce(sqlDb(Promise.reject(raw)).db);
  let thrown: unknown;
  try {
    await run();
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toEqual(new Error(`Lead store ${op} failed`));
  expect(thrown).not.toHaveProperty("cause");
  const seen = inspect([thrown, log.mock.calls], {
    showHidden: true,
    depth: null,
  });
  expect(seen).not.toContain(EMAIL);
  expect(seen).not.toContain(COMPANY);
  expect(log).toHaveBeenCalledWith(`Lead store ${op} failed`, {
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
