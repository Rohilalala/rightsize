import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { PostgresError } from "postgres";
import { afterEach, expect, test, vi } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import type { Workload } from "@/schema/workload";
import { db } from "@/server/db/client";
// Frozen: a real stored report from engine version 1. Never regenerate it.
import storedV1 from "@/server/fixtures/stored-result-v1.json";
import {
  getReport,
  isReportId,
  newReportId,
  ReportIdTaken,
  type ReportStore,
  reportStore,
  type StoredReport,
} from "@/server/reports";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// The real database client never loads in tests: any query fails loudly
// unless a test hands in a fake for one call.
vi.mock("@/server/db/client", () => ({
  db: vi.fn(() => {
    throw new Error("tests must not touch the database");
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const workload: Workload = {
  lines: [
    {
      id: "l1",
      label: "Support bot",
      modelId: "gpt-4o",
      requestsPerMonth: 100_000,
      inputTokens: 1_000,
      outputTokens: 200,
      task: "chat",
      quality: "good_enough",
      cachedPrefixShare: 0,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
    },
  ],
};
const stored: StoredReport = {
  workload,
  result: runEngine(workload, engineData),
  createdAt: new Date("2026-12-21T00:00:00Z"),
};
// What parsing adds: an empty priceNotes on any line saved without one (a row
// from before the engine produced the field); a line that has it keeps it.
const withDefaults = <T extends { lines: object[] }>(r: T) => ({
  ...r,
  lines: r.lines.map((l) => ({ priceNotes: [], ...l })),
});
const storeOf = (row: unknown): ReportStore => ({
  save: async () => {},
  // A database row is untrusted; tests hand back whatever shape they need.
  get: async () => row as StoredReport | null,
});
const untouchable: ReportStore = {
  save: () => {
    throw new Error("store.save called");
  },
  get: () => {
    throw new Error("store.get called");
  },
};

test("newReportId is 12 URL-safe characters", () => {
  expect(newReportId()).toMatch(/^[A-Za-z0-9_-]{12}$/);
});

test("1,000 generated IDs are all distinct", () => {
  const ids = new Set(Array.from({ length: 1000 }, newReportId));
  expect(ids.size).toBe(1000);
});

test("an ID is 9 random bytes in canonical base64url over the whole alphabet", () => {
  const ids = Array.from({ length: 1000 }, newReportId);
  for (const id of ids) {
    const bytes = Buffer.from(id, "base64url");
    expect(bytes.length).toBe(9);
    expect(bytes.toString("base64url")).toBe(id);
  }
  // 12,000 characters drawn from 64 all appear; a hex ID would use only 16.
  expect(new Set(ids.join("")).size).toBe(64);
});

test.each([
  "",
  "short",
  "abcdefghijklm", // 13 characters
  "../../etc/pw",
  "abcdefghijk/",
  "abcdefghijk.",
])("isReportId(%j) is false", (s) => {
  expect(isReportId(s)).toBe(false);
});

test("isReportId accepts a generated ID", () => {
  expect(isReportId(newReportId())).toBe(true);
});

test("a malformed ID resolves to null without calling the store", async () => {
  await expect(getReport("../../etc/pw", untouchable)).resolves.toBeNull();
  await expect(getReport("", untouchable)).resolves.toBeNull();
});

test("a valid stored report comes back as it was saved, plus defaults", async () => {
  await expect(getReport(newReportId(), storeOf(stored))).resolves.toEqual({
    ...stored,
    result: withDefaults(stored.result),
  });
});

// A permanent report URL must keep loading, whatever the engine gains later.
test("the frozen v1 report still loads, with priceNotes on every line", async () => {
  const row = { ...storedV1, createdAt: new Date("2026-12-21T00:00:00Z") };
  const got = await getReport(newReportId(), storeOf(row));
  expect(got).not.toBeNull();
  expect(got?.workload).toEqual(storedV1.workload);
  // A report keeps the engine version it was made with; new ones say "3".
  expect(got?.result.engineVersion).toBe("1");
  expect(got?.result.lines).toHaveLength(storedV1.result.lines.length);
  for (const l of got?.result.lines ?? [])
    expect(l).toHaveProperty("priceNotes", expect.any(Array));
});

test("a stored number that is null (JSON's NaN or Infinity) is not found", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const result = structuredClone(stored.result) as unknown as {
    totals: Record<string, unknown>;
  };
  result.totals.current = null;
  const row = { ...stored, result };
  await expect(getReport(newReportId(), storeOf(row))).resolves.toBeNull();
});

test("getReport returns the parsed row, not the raw one", async () => {
  const [first] = workload.lines;
  const row = {
    ...stored,
    workload: { lines: [{ ...first, stray: "x" }] },
    result: { ...stored.result, addedLater: 1 },
  };
  const got = await getReport(newReportId(), storeOf(row));
  expect(got?.workload).toEqual(workload); // unknown workload keys stripped
  expect(got?.result).not.toBe(row.result);
  expect(got?.result).toEqual(withDefaults(row.result)); // extra key kept
});

test("a missing report is null", async () => {
  await expect(getReport(newReportId(), storeOf(null))).resolves.toBeNull();
});

test.each([
  ["a workload with no lines", { ...stored, workload: { lines: [] } }],
  ["a result without totals", { ...stored, result: { lines: [] } }],
  ["a result that is not an object", { ...stored, result: "oops" }],
])("a row with %s is treated as not found and logged", async (_, row) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(getReport(newReportId(), storeOf(row))).resolves.toBeNull();
  expect(log).toHaveBeenCalledOnce();
});

test("a failed row is logged by key names only, never its content or ID", async () => {
  const secret = "s3cret-7f3a";
  const [first] = workload.lines;
  const row = {
    ...stored,
    workload: { lines: [{ ...first, label: `${secret}\u0000` }] },
    result: { ...stored.result, totals: secret },
  };
  const id = newReportId();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(getReport(id, storeOf(row))).resolves.toBeNull();
  const logged = inspect(log.mock.calls, { showHidden: true, depth: null });
  expect(logged).not.toContain(secret);
  expect(logged).not.toContain(id);
  expect(log).toHaveBeenCalledWith("A stored report failed validation", {
    validId: true,
    keys: ["workload.lines.0.label", "result.totals"],
  });
});

// Drizzle's error carries the SQL and its parameters; the driver's carries the
// server message. Each holds the secret and the report ID here.
const SECRET = "s3cret-7f3a";
const driverError = (code: string, id: string) =>
  new DrizzleQueryError(
    `select "workload" from "reports" where "reports"."id" = $1 -- ${SECRET}`,
    [id, 1],
    new PostgresError({ code, message: `boom ${SECRET} ${id}` }),
  );
interface FakeQuery {
  insert(): FakeQuery;
  values(): Promise<never>;
  select(): FakeQuery;
  from(): FakeQuery;
  where(): FakeQuery;
  limit(): Promise<never>;
}
function failingDb(error: Error) {
  const fail = () => Promise.reject(error);
  const q: FakeQuery = {
    insert: () => q,
    values: fail,
    select: () => q,
    from: () => q,
    where: () => q,
    limit: fail,
  };
  return q as unknown as ReturnType<typeof db>;
}
async function thrownBy(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (e) {
    return e;
  }
  throw new Error("expected a rejection");
}

test("a failing read throws a fixed error and logs only name and SQLSTATE", async () => {
  const id = newReportId();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(db).mockReturnValueOnce(failingDb(driverError("57014", id)));
  const thrown = await thrownBy(() => getReport(id));
  expect(thrown).toEqual(new Error("Report store read failed"));
  expect(thrown).not.toHaveProperty("cause");
  const seen = inspect([thrown, log.mock.calls], {
    showHidden: true,
    depth: null,
  });
  expect(seen).not.toContain(SECRET);
  expect(seen).not.toContain(id);
  expect(log).toHaveBeenCalledWith("Report store read failed", {
    name: "Error", // DrizzleQueryError does not set its own name
    code: "57014",
  });
});

test.each([
  ["23505", ReportIdTaken],
  ["23514", Error],
])("a failing save with SQLSTATE %s throws a fixed %o", async (code, kind) => {
  const id = newReportId();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(db).mockReturnValueOnce(failingDb(driverError(code, id)));
  const thrown = await thrownBy(() =>
    reportStore.save(id, workload, stored.result),
  );
  expect(thrown).toBeInstanceOf(kind);
  expect(thrown instanceof ReportIdTaken).toBe(code === "23505");
  expect(thrown).not.toHaveProperty("cause");
  const seen = inspect([thrown, log.mock.calls], {
    showHidden: true,
    depth: null,
  });
  expect(seen).not.toContain(SECRET);
  expect(seen).not.toContain(id);
  expect(log).toHaveBeenCalledWith("Report store save failed", {
    name: "Error", // DrizzleQueryError does not set its own name
    code,
  });
});

test.each([
  "read",
  "save",
] as const)("a client that fails to start is a fixed %s error with nothing echoed", async (op) => {
  const id = newReportId();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(db).mockImplementationOnce(() => {
    throw new Error(`channel_binding ${SECRET} is not supported`);
  });
  const thrown = await thrownBy(() =>
    op === "read"
      ? reportStore.get(id)
      : reportStore.save(id, workload, stored.result),
  );
  expect(thrown).toEqual(new Error(`Report store ${op} failed`));
  expect(thrown).not.toHaveProperty("cause");
  const seen = inspect([thrown, log.mock.calls], {
    showHidden: true,
    depth: null,
  });
  expect(seen).not.toContain(SECRET);
  expect(log).toHaveBeenCalledWith(`Report store ${op} failed`, {
    name: "Error",
    code: undefined,
  });
});

test.each([
  "requestsPerMonth",
  "inputTokens",
] as const)("a report stored with %s of 0, from before the minimum, still opens", async (field) => {
  const old = { lines: [{ ...workload.lines[0], [field]: 0 }] };
  const row = { ...stored, workload: old, result: runEngine(old, engineData) };
  await expect(getReport(newReportId(), storeOf(row))).resolves.toMatchObject({
    workload: old,
  });
});
