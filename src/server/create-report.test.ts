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
import type { ReportStore } from "@/server/reports";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));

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

// What the real store throws on a duplicate primary key: Drizzle wraps the
// driver's PostgresError (SQLSTATE 23505) as `cause`.
const uniqueViolation = () =>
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
      if (taken.includes(id) || rows.has(id)) throw uniqueViolation();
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

test("a failing save is a server error, logged and not shown", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const store: ReportStore = {
    save: async () => {
      throw new Error("connection refused at 10.0.0.1");
    },
    get: async () => null,
  };
  const r = await createReportWith(workload, deps({ store }));
  expect(r).toEqual({ ok: false, error: "server" });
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
    "22P05",
  ],
  [
    "an error with secret extra properties",
    Object.assign(new Error(`boom ${SECRET}`), {
      query: SECRET,
      params: [SECRET],
      code: SECRET,
      detail: SECRET,
    }),
    undefined,
  ],
])("%s is logged without its message, query, parameters or the input", async (_, error, code) => {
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
  expect(log).toHaveBeenCalledWith("createReport failed", {
    name: error.name,
    code,
  });
});
