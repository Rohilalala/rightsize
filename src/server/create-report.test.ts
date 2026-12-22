import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { PostgresError } from "postgres";
import { afterEach, expect, test, vi } from "vitest";
import { engineData } from "@/data";
import type { EngineData } from "@/data/types";
import { type EngineResult, runEngine } from "@/engine";
import type { Workload } from "@/schema/workload";
import {
  type CreateReportDeps,
  createReportWith,
} from "@/server/create-report";
import { ReportIdTaken, type ReportStore } from "@/server/reports";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// `reports.ts` is loaded for ReportIdTaken; its database client never is.
vi.mock("@/server/db/client", () => ({
  db: () => {
    throw new Error("tests must not touch the database");
  },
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

// A raw driver error for a duplicate key, as a store must never pass on.
const rawUniqueViolation = () =>
  new DrizzleQueryError(
    'insert into "reports" ...',
    [],
    new PostgresError({
      code: "23505",
      message: 'duplicate key value violates unique constraint "reports_pkey"',
    }),
  );

// In-memory store; `taken` IDs already exist, so saving one is a collision.
function memoryStore(taken: string[] = []) {
  const rows = new Map<string, { workload: Workload; result: EngineResult }>();
  const store: ReportStore = {
    save: async (id, w, result) => {
      if (taken.includes(id) || rows.has(id)) throw new ReportIdTaken();
      rows.set(id, { workload: w, result });
    },
    get: async () => {
      throw new Error("not used here");
    },
  };
  return { rows, store };
}

const deps = (over: Partial<CreateReportDeps>): CreateReportDeps => ({
  store: memoryStore().store,
  allow: async () => true,
  newId: () => "id-1",
  data: engineData,
  ...over,
});

test("a valid workload is stored under a new ID with the server's own result", async () => {
  const { rows, store } = memoryStore();
  const r = await createReportWith(workload, deps({ store }));
  expect(r).toEqual({ ok: true, id: "id-1" });
  expect([...rows.keys()]).toEqual(["id-1"]);
  expect(rows.get("id-1")?.workload).toEqual(workload);
  expect(rows.get("id-1")?.result.totals.current).toBe(
    runEngine(workload, engineData).totals.current,
  );
});

test("a forged result from the client is ignored and stripped", async () => {
  const { rows, store } = memoryStore();
  const forged = {
    ...workload,
    result: { totals: { current: 1, monthlySavings: 1e9 } },
  };
  const r = await createReportWith(forged, deps({ store }));
  expect(r).toEqual({ ok: true, id: "id-1" });
  expect(rows.get("id-1")?.result).toEqual(runEngine(workload, engineData));
  expect(rows.get("id-1")?.workload).not.toHaveProperty("result");
});

const line = workload.lines[0];
test.each([
  ["no lines", { lines: [] }],
  ["a negative request count", { lines: [{ ...line, requestsPerMonth: -1 }] }],
  ["a model not in the snapshot", { lines: [{ ...line, modelId: "nope" }] }],
  ["not an object", "lines"],
])("%s is invalid and nothing is stored", async (_, input) => {
  const { rows, store } = memoryStore();
  const r = await createReportWith(input, deps({ store }));
  expect(r).toEqual({ ok: false, error: "invalid" });
  expect(rows.size).toBe(0);
});

test("100,000 lines are invalid, and the engine never runs", async () => {
  const { rows, store } = memoryStore();
  // The engine reads more than the model list; any such read turns the
  // answer into "server".
  const data = new Proxy({} as EngineData, {
    get: (_, key) => {
      if (key === "snapshot") return engineData.snapshot;
      throw new Error("engine ran");
    },
  });
  const r = await createReportWith(
    { lines: Array(100_000).fill(workload.lines[0]) },
    deps({ store, data }),
  );
  expect(r).toEqual({ ok: false, error: "invalid" });
  expect(rows.size).toBe(0);
});

// A request that does not fit its model leaves the line unassessed: no price,
// no recommendation. The form refuses it first (the same fit rule); the
// server refuses it too, so a stored report never holds an unassessed line.
const tooLong = {
  ...line,
  id: "l2",
  modelId: "meta-models/Muse-Glimmer-30B", // a 131,072-token window
  inputTokens: 150_000,
  outputTokens: 1_000,
};
test.each([
  ["its only line does not fit its model", { lines: [tooLong] }],
  ["one of its lines does not fit its model", { lines: [line, tooLong] }],
])("a workload where %s is invalid and nothing is stored", async (_, input) => {
  expect(
    runEngine(input as Workload, engineData).lines.some((l) => l.unassessed),
  ).toBe(true);
  const { rows, store } = memoryStore();
  const r = await createReportWith(input, deps({ store }));
  expect(r).toEqual({ ok: false, error: "invalid" });
  expect(rows.size).toBe(0);
});

test("when rate limited, nothing is stored and the engine never runs", async () => {
  const { rows, store } = memoryStore();
  // Any read of the engine data throws, which would turn the answer into "server".
  const data = new Proxy({} as EngineData, {
    get: () => {
      throw new Error("engine ran");
    },
  });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const r = await createReportWith(
    workload,
    deps({ store, data, allow: async () => false }),
  );
  expect(r).toEqual({ ok: false, error: "rate_limited" });
  expect(rows.size).toBe(0);
  expect(log).not.toHaveBeenCalled();
});

test("an invalid input that is also rate limited is rate_limited", async () => {
  const r = await createReportWith(
    { lines: [] },
    deps({ allow: async () => false }),
  );
  expect(r).toEqual({ ok: false, error: "rate_limited" });
});

// A retry after any other error could duplicate an insert that committed but
// timed out, so only ReportIdTaken is retried.
test.each([
  ["a generic error", () => new Error("connection refused at 10.0.0.1")],
  ["a raw 23505 that is not ReportIdTaken", rawUniqueViolation],
])("%s from save is a server error with no retry", async (_, error) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const save = vi.fn<ReportStore["save"]>(async () => {
    throw error();
  });
  const r = await createReportWith(
    workload,
    deps({ store: { save, get: async () => null } }),
  );
  expect(r).toEqual({ ok: false, error: "server" });
  expect(save).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledOnce();
});

test("an ID collision retries once with a new ID", async () => {
  const { rows, store } = memoryStore(["id-1"]);
  const newId = vi
    .fn<() => string>()
    .mockReturnValueOnce("id-1")
    .mockReturnValueOnce("id-2");
  const r = await createReportWith(workload, deps({ store, newId }));
  expect(r).toEqual({ ok: true, id: "id-2" });
  expect([...rows.keys()]).toEqual(["id-2"]);
});

test("two collisions in a row are a server error, with no third try", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rows, store } = memoryStore(["id-1", "id-2"]);
  const newId = vi
    .fn<() => string>()
    .mockReturnValueOnce("id-1")
    .mockReturnValueOnce("id-2")
    .mockReturnValueOnce("id-3");
  const r = await createReportWith(workload, deps({ store, newId }));
  expect(r).toEqual({ ok: false, error: "server" });
  expect(newId).toHaveBeenCalledTimes(2);
  expect(rows.size).toBe(0);
});

const SECRET = "s3cret-7f3a";
test.each([
  [
    "a wrapped driver error",
    new DrizzleQueryError(
      `insert into "reports" values ('${SECRET}')`,
      [SECRET],
      new PostgresError({
        code: "22P05",
        message: `unsupported character ${SECRET}`,
        detail: SECRET,
        where: SECRET,
      }),
    ),
  ],
  [
    "an error with secret extra properties",
    Object.assign(new Error(`boom ${SECRET}`), {
      query: SECRET,
      params: [SECRET],
      code: SECRET,
      detail: SECRET,
    }),
  ],
])("%s is logged without its message, query, parameters or the input", async (_, error) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const store: ReportStore = {
    save: async () => {
      throw error;
    },
    get: async () => null,
  };
  const input = { lines: [{ ...line, label: SECRET }] };
  const r = await createReportWith(input, deps({ store }));
  expect(r).toEqual({ ok: false, error: "server" });
  expect(log).toHaveBeenCalledOnce();
  const logged = inspect(log.mock.calls, { showHidden: true, depth: null });
  expect(logged).not.toContain(SECRET);
  expect(log).toHaveBeenCalledWith("createReport failed", { name: error.name });
});

test.each([
  "requestsPerMonth",
  "inputTokens",
] as const)("a new workload with %s of 0 is refused and nothing is stored", async (field) => {
  const { rows, store } = memoryStore();
  const none = { lines: [{ ...workload.lines[0], [field]: 0 }] };
  await expect(createReportWith(none, deps({ store }))).resolves.toEqual({
    ok: false,
    error: "invalid",
  });
  expect(rows.size).toBe(0);
});
