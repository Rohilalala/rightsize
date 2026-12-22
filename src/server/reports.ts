import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { EngineResult } from "@/engine";
import { storedWorkloadSchema, type Workload } from "@/schema/workload";
import { db } from "@/server/db/client";
import { reports } from "@/server/db/schema";
import { resultSchema } from "@/server/result-schema";

export interface StoredReport {
  workload: Workload;
  result: EngineResult;
  createdAt: Date;
}
// A store never lets a driver or Drizzle error out: it throws a fixed Error,
// or ReportIdTaken from `save` when the ID already exists.
export interface ReportStore {
  save(id: string, workload: Workload, result: EngineResult): Promise<void>;
  get(id: string): Promise<StoredReport | null>;
}

export class ReportIdTaken extends Error {
  constructor() {
    super("Report ID already taken");
    this.name = "ReportIdTaken";
  }
}

// 9 random bytes = 72 bits, exactly 12 base64url characters (no padding).
export function newReportId(): string {
  return randomBytes(9).toString("base64url");
}

export function isReportId(s: string): boolean {
  return /^[A-Za-z0-9_-]{12}$/.test(s);
}

// The Postgres SQLSTATE, five characters. postgres.js puts it on its
// PostgresError as `code` (src/errors.js); Drizzle wraps that as `cause`.
export function sqlState(e: unknown): string | undefined {
  if (!(e instanceof Error)) return undefined;
  const code = "code" in e ? e.code : undefined;
  if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
  return sqlState(e.cause);
}

// Drizzle's message is "Failed query: <sql> params: <values>": the report ID
// and the workload. Log the name and SQLSTATE only; throw a fresh error with
// no cause.
function storeError(op: "read" | "save", e: unknown): Error {
  const code = sqlState(e);
  const message = `Report store ${op} failed`;
  console.error(message, {
    name: e instanceof Error ? e.name : typeof e,
    code,
  });
  return op === "save" && code === "23505"
    ? new ReportIdTaken()
    : new Error(message);
}

export const reportStore: ReportStore = {
  // db() is inside the try too: creating the client can throw with
  // connection-string values in the message (channel_binding, sslrootcert).
  async save(id, workload, result) {
    try {
      await db().insert(reports).values({
        id,
        workload,
        result,
        priceSnapshot: result.snapshotId,
        engineVersion: result.engineVersion,
      });
    } catch (e) {
      throw storeError("save", e);
    }
  },
  async get(id) {
    try {
      const [row] = await db()
        .select({
          workload: reports.workload,
          result: reports.result,
          createdAt: reports.createdAt,
        })
        .from(reports)
        .where(eq(reports.id, id))
        .limit(1);
      return row ?? null;
    } catch (e) {
      throw storeError("read", e);
    }
  },
};

// A stored workload may hold the 0 requests or input tokens that a new one
// may not (createReport uses workloadSchema): its report must keep opening.
const storedSchema = z.object({
  workload: storedWorkloadSchema,
  result: resultSchema,
});

// `store` is a seam for tests; callers pass only the ID.
export async function getReport(
  id: string,
  store: ReportStore = reportStore,
): Promise<StoredReport | null> {
  if (!isReportId(id)) return null;
  const report = await store.get(id);
  if (!report) return null;
  const checked = storedSchema.safeParse(report);
  if (!checked.success) {
    // Key names only: never stored content, nor the ID, which opens the
    // report. A malformed ID returned null above.
    console.error("A stored report failed validation", {
      validId: true,
      keys: checked.error.issues.map((i) => i.path.map(String).join(".")),
    });
    return null;
  }
  return { ...checked.data, createdAt: report.createdAt };
}
