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
import {
  checkEmailToWith,
  checkLimitWith,
  type Limiter,
} from "@/server/ratelimit";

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
const OK = { ok: true };

const input = {
  email: "ana@example.com",
  kind: "save_report",
  wantsCall: false,
  reportId: REPORT,
  website: "",
};

// In memory, with the same unique key as the `leads` table.
type Row = StoredLead & { id: string; emailedAt: Date | null };
const sameLead = (a: StoredLead, b: StoredLead) =>
  a.reportId === b.reportId && a.email === b.email && a.kind === b.kind;
function memoryStore() {
  const rows: Row[] = [];
  const store = {
    // As the real store: a repeat only ORs in its call request.
    save: vi.fn(async (lead: StoredLead) => {
      const row = rows.find((r) => sameLead(r, lead));
      if (row) row.wantsCall ||= lead.wantsCall;
      else
        rows.push({ ...lead, id: `lead-${rows.length + 1}`, emailedAt: null });
    }),
    unsentId: vi.fn(
      async (lead: StoredLead) =>
        rows.find((r) => sameLead(r, lead) && r.emailedAt === null)?.id ?? null,
    ),
    markEmailed: vi.fn(async (id: string) => {
      const row = rows.find((r) => r.id === id);
      if (row) row.emailedAt = new Date();
    }),
  } satisfies LeadStore;
  return { rows, store };
}
const failingStore = (error: unknown): LeadStore => ({
  save: () => Promise.reject(error),
  unsentId: async () => null,
  markEmailed: async () => {},
});
// A stored row for `input`, emailed or not.
const storedRow = (emailed: boolean): Row => ({
  email: "ana@example.com",
  kind: "save_report",
  wantsCall: false,
  reportId: REPORT,
  id: "lead-1",
  emailedAt: emailed ? new Date() : null,
});

// `defer` starts the work at once; `save` returns the answer only after the
// deferred work has finished too, so tests can check what it did.
function setup(over: Partial<SaveLeadDeps> = {}) {
  const { rows, store } = memoryStore();
  const deferred: Promise<void>[] = [];
  const deps = {
    store,
    allow: vi.fn(async () => true),
    reportExists: vi.fn(async (id: string) => id === REPORT || id === SECOND),
    allowEmailFromClient: vi.fn(async () => true),
    allowEmailTo: vi.fn(async (_to: string) => true),
    sendEmail: vi.fn(async () => true),
    defer: vi.fn((work: () => Promise<void>) => {
      deferred.push(work());
    }),
    ...over,
  };
  const save = async (x: unknown) => {
    const answer = await saveLeadWith(x, deps);
    await Promise.all(deferred.splice(0));
    return answer;
  };
  return { rows, deps, save };
}

// The real limiter checks (ratelimit.ts) over limiters that record each
// call by kind; `refuse` makes that kind refuse, `missing` leaves it
// unconfigured. The client IP is fixed.
type Kind = "email_ip" | "email_to" | "email_all";
function limited(calls: string[], refuse?: Kind, missing?: Kind) {
  const of = (kind: Kind): Limiter[] | null =>
    kind === missing
      ? null
      : [
          {
            limit: async () => {
              calls.push(kind);
              return { success: kind !== refuse };
            },
          },
        ];
  return {
    allowEmailFromClient: () =>
      checkLimitWith("email_ip", "1.2.3.4", of("email_ip")),
    allowEmailTo: (to: string) =>
      checkEmailToWith(to, {
        email_to: of("email_to"),
        email_all: of("email_all"),
      }),
  };
}

test("a refused rate limit answers rate_limited and nothing else runs", async () => {
  const { rows, deps, save } = setup({ allow: vi.fn(async () => false) });
  await expect(save(input)).resolves.toEqual({
    ok: false,
    error: "rate_limited",
  });
  expect(deps.reportExists).not.toHaveBeenCalled();
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(deps.defer).not.toHaveBeenCalled();
  expect(rows).toEqual([]);
});

test.each([
  ["a valid lead", input],
  ["an otherwise invalid lead", { ...input, email: "nope", reportId: "x" }],
])("a filled honeypot on %s looks like success and does nothing", async (_, lead) => {
  const { rows, deps, save } = setup();
  await expect(save({ ...lead, website: "spam.example" })).resolves.toEqual(OK);
  expect(deps.reportExists).not.toHaveBeenCalled();
  expect(deps.store.save).not.toHaveBeenCalled();
  expect(deps.defer).not.toHaveBeenCalled();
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
  expect(deps.defer).not.toHaveBeenCalled();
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

// The answer must not depend on stored state or on the email: whether the
// lead is new, already emailed or not, and whatever the limits and the
// provider do, a saved (or ignored) submission gets exactly the same answer.
test("every saved or ignored submission gets exactly the same answer", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const seeded = (emailed: boolean) => {
    const s = setup();
    s.rows.push(storedRow(emailed));
    return s.save(input);
  };
  const { store } = memoryStore();
  const cases: Record<string, () => Promise<unknown>> = {
    new: () => setup().save(input),
    "already emailed": () => seeded(true),
    "not yet emailed": () => seeded(false),
    "client limit refuses": () =>
      setup({ allowEmailFromClient: async () => false }).save(input),
    "recipient limits refuse": () =>
      setup({ allowEmailTo: async () => false }).save(input),
    "limits fail": () =>
      setup({ allowEmailTo: () => Promise.reject(new Error("x")) }).save(input),
    "send fails": () => setup({ sendEmail: async () => false }).save(input),
    "send throws": () =>
      setup({ sendEmail: () => Promise.reject(new Error("x")) }).save(input),
    "recording fails": () =>
      setup({
        store: { ...store, markEmailed: () => Promise.reject(new Error("x")) },
      }).save(input),
    honeypot: () => setup().save({ ...input, website: "spam.example" }),
  };
  for (const [name, run] of Object.entries(cases))
    expect([name, await run()]).toStrictEqual([name, OK]);
});

test("the answer never waits for the email", async () => {
  const { deps } = setup({
    sendEmail: vi.fn(() => new Promise<boolean>(() => {})),
  });
  await expect(saveLeadWith(input, deps)).resolves.toStrictEqual(OK);
  // The deferred work really did reach the send, which never finishes.
  await vi.waitFor(() => expect(deps.sendEmail).toHaveBeenCalledOnce());
});

test("a first submission is stored, then emailed and recorded after the answer", async () => {
  const steps: string[] = [];
  const { store, rows } = memoryStore();
  const { save } = setup({
    store: {
      save: async (lead) => {
        steps.push("save");
        return store.save(lead);
      },
      unsentId: async (lead) => {
        steps.push("unsent?");
        return store.unsentId(lead);
      },
      markEmailed: async (id) => {
        steps.push(`mark ${id}`);
        return store.markEmailed(id);
      },
    },
    allowEmailFromClient: async () => {
      steps.push("client limit");
      return true;
    },
    allowEmailTo: async (to) => {
      steps.push(`recipient limits ${to}`);
      return true;
    },
    sendEmail: async (to, reportId, kind) => {
      steps.push(`send ${to} ${reportId} ${kind}`);
      return true;
    },
    defer: (work) => {
      steps.push("answer");
      void work();
    },
  });
  await expect(save({ ...input, wantsCall: true })).resolves.toEqual(OK);
  await vi.waitFor(() => expect(steps).toContain("mark lead-1"));
  expect(steps).toEqual([
    "save",
    "answer",
    "client limit",
    "unsent?",
    "recipient limits ana@example.com",
    `send ana@example.com ${REPORT} save_report`,
    "mark lead-1",
  ]);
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
});

// The client pays the same whatever is stored: email_ip is charged before
// the lookup, and a lead already emailed then stops, spending nothing of the
// recipient's or the day's allowance.
test("an already-emailed lead makes one limiter call (email_ip) and no send", async () => {
  const calls: string[] = [];
  const { rows, deps, save } = setup(limited(calls));
  rows.push(storedRow(true));
  await expect(save(input)).resolves.toEqual(OK);
  expect(calls).toEqual(["email_ip"]);
  expect(deps.sendEmail).not.toHaveBeenCalled();
  expect(deps.store.markEmailed).not.toHaveBeenCalled();
});

test.each([
  ["a new lead", false],
  ["a lead not yet emailed", true],
])("%s makes the three limiter calls in order, then sends", async (_, seeded) => {
  const calls: string[] = [];
  const { rows, deps, save } = setup(limited(calls));
  if (seeded) rows.push(storedRow(false));
  await save(input);
  expect(calls).toEqual(["email_ip", "email_to", "email_all"]);
  expect(deps.sendEmail).toHaveBeenCalledOnce();
  expect(deps.store.markEmailed).toHaveBeenCalledExactlyOnceWith("lead-1");
});

test("a refused email_ip makes no store lookup and no other limiter call", async () => {
  const calls: string[] = [];
  const { deps, save } = setup(limited(calls, "email_ip"));
  await expect(save(input)).resolves.toEqual(OK);
  expect(calls).toEqual(["email_ip"]);
  expect(deps.store.unsentId).not.toHaveBeenCalled();
  expect(deps.sendEmail).not.toHaveBeenCalled();
});

test.each([
  ["email_ip", []],
  ["email_to", ["email_ip"]],
  ["email_all", ["email_ip", "email_to"]],
] as const)("an unavailable %s limiter means no send", async (kind, before) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const calls: string[] = [];
  const { rows, deps, save } = setup(limited(calls, undefined, kind));
  await expect(save(input)).resolves.toEqual(OK);
  expect(calls).toEqual(before);
  expect(deps.sendEmail).not.toHaveBeenCalled();
  expect(rows[0]?.emailedAt).toBeNull();
});

test.each([
  [
    "refused by the client limit",
    { allowEmailFromClient: vi.fn(async () => false) },
  ],
  [
    "refused by the recipient limits",
    { allowEmailTo: vi.fn(async () => false) },
  ],
  [
    "failing in the send limits",
    { allowEmailTo: vi.fn(() => Promise.reject(new Error("x"))) },
  ],
  ["not accepted by the provider", { sendEmail: vi.fn(async () => false) }],
  [
    "throwing in the provider",
    { sendEmail: vi.fn(() => Promise.reject(new Error("x"))) },
  ],
])("an email %s leaves the lead stored and unsent", async (_, over) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, deps, save } = setup(over);
  await expect(save(input)).resolves.toEqual(OK);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.emailedAt).toBeNull();
  expect(deps.store.markEmailed).not.toHaveBeenCalled();
});

test("a refused send limit sends nothing", async () => {
  const { deps, save } = setup({ allowEmailTo: vi.fn(async () => false) });
  await save(input);
  expect(deps.sendEmail).not.toHaveBeenCalled();
});

test("a repeat of a lead whose email never went out tries again and records it", async () => {
  const sendEmail = vi.fn(async () => false);
  const { rows, deps, save } = setup({ sendEmail });
  await save(input);
  expect(rows[0]?.emailedAt).toBeNull();
  sendEmail.mockResolvedValue(true);
  await expect(save(input)).resolves.toEqual(OK);
  expect(rows).toHaveLength(1);
  expect(deps.allowEmailTo).toHaveBeenCalledTimes(2);
  expect(sendEmail).toHaveBeenCalledTimes(2);
  expect(deps.store.markEmailed).toHaveBeenCalledExactlyOnceWith("lead-1");
  expect(rows[0]?.emailedAt).toEqual(expect.any(Date));
});

test("the same lead again is stored once and emailed once", async () => {
  const { rows, deps, save } = setup();
  await save(input);
  await expect(save(input)).resolves.toEqual(OK);
  expect(rows).toHaveLength(1);
  expect(deps.store.save).toHaveBeenCalledTimes(2);
  expect(deps.allowEmailFromClient).toHaveBeenCalledTimes(2);
  expect(deps.allowEmailTo).toHaveBeenCalledOnce();
  expect(deps.sendEmail).toHaveBeenCalledOnce();
  expect(deps.store.markEmailed).toHaveBeenCalledOnce();
});

test("a repeat with the call box ticked is saved, answers the same, and sends no second email", async () => {
  const { rows, deps, save } = setup();
  await save(input);
  await expect(save({ ...input, wantsCall: true })).resolves.toEqual(OK);
  await expect(save(input)).resolves.toEqual(OK);
  expect(deps.store.save).toHaveBeenCalledTimes(3);
  expect(deps.store.save).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ wantsCall: true }),
  );
  expect(rows).toEqual([
    expect.objectContaining({ wantsCall: true, emailedAt: expect.any(Date) }),
  ]);
  expect(deps.sendEmail).toHaveBeenCalledOnce();
});

test("a sent email that cannot be recorded has its own log line", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { store } = memoryStore();
  const { save } = setup({
    store: { ...store, markEmailed: () => Promise.reject(new Error("db")) },
  });
  await expect(save(input)).resolves.toEqual(OK);
  expect(log.mock.calls).toEqual([
    ["Report email sent but not recorded", { name: "Error" }],
  ]);
});

test("one address in any letter case is one lead per report", async () => {
  const { rows, deps, save } = setup();
  await save({ ...input, email: "User@Example.com" });
  await expect(save({ ...input, email: "user@example.COM" })).resolves.toEqual(
    OK,
  );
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
    allowEmailTo: (to) =>
      checkEmailToWith(to, { email_to: [recorder], email_all: [ok] }),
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
  await expect(save({ ...input, kind: "price_alert" })).resolves.toEqual(OK);
  expect(rows.map((r) => r.kind)).toEqual(["save_report", "price_alert"]);
  expect(deps.sendEmail).toHaveBeenCalledTimes(2);
  expect(deps.sendEmail).toHaveBeenLastCalledWith(
    "ana@example.com",
    REPORT,
    "price_alert",
  );
});

test("a store failure is a server error and no email work is scheduled", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { deps, save } = setup({ store: failingStore(new Error("boom")) });
  await expect(save(input)).resolves.toEqual({ ok: false, error: "server" });
  expect(deps.defer).not.toHaveBeenCalled();
});

test("a failing report lookup is a server error and nothing is stored", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, save } = setup({
    reportExists: vi.fn(() => Promise.reject(new Error("boom"))),
  });
  await expect(save(input)).resolves.toEqual({ ok: false, error: "server" });
  expect(rows).toEqual([]);
});

test("a failing unsent-lead lookup sends nothing and logs a fixed line", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { store } = memoryStore();
  const { deps, save } = setup({
    store: { ...store, unsentId: () => Promise.reject(new Error("db")) },
  });
  await expect(save(input)).resolves.toEqual(OK);
  expect(deps.allowEmailTo).not.toHaveBeenCalled();
  expect(log.mock.calls).toEqual([["Report email failed", { name: "Error" }]]);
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

test.each([
  ["a pasted tab", "Acme\tInc", "Acme Inc"],
  ["pasted line breaks", "Acme\r\n\nInc\n", "Acme Inc"],
  ["control characters", "Ac\u0007me\u0000Inc\u007f", "Ac me Inc"],
  ["a lone surrogate", "Acme\uD800 \uDC00Inc", "Acme Inc"],
  ["nothing but controls", "\u0000\t", undefined],
])("%s in company or role is tidied, not refused", async (_, typed, stored) => {
  const { rows, save } = setup();
  await expect(
    save({ ...input, company: typed, role: typed }),
  ).resolves.toEqual(OK);
  expect(rows[0]?.company).toBe(stored);
  expect(rows[0]?.role).toBe(stored);
});

test("a spend band is kept", async () => {
  const { rows, save } = setup();
  await save({ ...input, spendBand: "10k-50k" });
  expect(rows[0]).toHaveProperty("spendBand", "10k-50k");
});

test.each([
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
  await expect(save({ ...input, company })).resolves.toEqual(OK);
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

test.each([
  ["the store", () => ({ store: failingStore(carrying()) })],
  [
    "the client limit",
    () => ({ allowEmailFromClient: () => Promise.reject(carrying()) }),
  ],
  [
    "the recipient limits",
    () => ({ allowEmailTo: () => Promise.reject(carrying()) }),
  ],
  ["the email", () => ({ sendEmail: () => Promise.reject(carrying()) })],
] as const)("no log line holds the email or company when %s fails", async (_, over) => {
  const spies = spyAllConsole();
  const { save } = setup(over());
  await save({ ...input, email: EMAIL, company: COMPANY });
  const logged = inspect(
    spies.map((s) => s.mock.calls),
    { showHidden: true, depth: null },
  );
  expect(logged).not.toContain(EMAIL);
  expect(logged).not.toContain(COMPANY);
  expect(spies[0]).toHaveBeenCalled(); // the failure itself is logged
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

// On the unique index a repeat changes only wants_call, and only from false
// to true: a call asked for once is never dropped, and nothing else moves.
test("the real store inserts once; a repeat only ORs in its call request", async () => {
  const fake = sqlDb(Promise.resolve([]));
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await expect(leadStore.save(lead)).resolves.toBeUndefined();
  expect(fake.queries).toEqual([
    {
      sql: 'insert into "leads" ("id", "report_id", "email", "company", "role", "spend_band", "kind", "wants_call", "created_at", "emailed_at") values (default, $1, $2, $3, default, default, $4, $5, default, default) on conflict ("report_id","email","kind") do update set "wants_call" = "leads"."wants_call" or excluded."wants_call"',
      params: [REPORT, EMAIL, COMPANY, "price_alert", false],
    },
  ]);
});

test.each([
  [[{ id: "uuid-9" }], "uuid-9"],
  [[], null],
])("the real store finds this lead's row only while unemailed (%j → %j)", async (found, id) => {
  const fake = sqlDb(Promise.resolve(found));
  vi.mocked(db).mockReturnValueOnce(fake.db);
  await expect(leadStore.unsentId(lead)).resolves.toBe(id);
  expect(fake.queries).toEqual([
    {
      sql: 'select "id" from "leads" where ("leads"."report_id" = $1 and "leads"."email" = $2 and "leads"."kind" = $3 and "leads"."emailed_at" is null) limit $4',
      params: [REPORT, EMAIL, "price_alert", 1],
    },
  ]);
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
  ["read", () => leadStore.unsentId(lead)],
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
