import { inspect } from "node:util";
import { afterEach, expect, test, vi } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import type { Workload } from "@/schema/workload";
import {
  getReport,
  isReportId,
  newReportId,
  type ReportStore,
  type StoredReport,
} from "@/server/reports";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// The real database client never loads in tests: any query fails loudly.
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
const stored: StoredReport = {
  workload,
  result: runEngine(workload, engineData),
  createdAt: new Date("2026-12-21T00:00:00Z"),
};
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

test("a valid stored report comes back as it was saved", async () => {
  await expect(getReport(newReportId(), storeOf(stored))).resolves.toEqual(
    stored,
  );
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
