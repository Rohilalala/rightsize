import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { EngineResult } from "@/engine";
import { type Workload, workloadSchema } from "@/schema/workload";
import { db } from "@/server/db/client";
import { reports } from "@/server/db/schema";

export interface StoredReport {
  workload: Workload;
  result: EngineResult;
  createdAt: Date;
}
export interface ReportStore {
  save(id: string, workload: Workload, result: EngineResult): Promise<void>;
  get(id: string): Promise<StoredReport | null>;
}

// 9 random bytes = 72 bits, exactly 12 base64url characters (no padding).
export function newReportId(): string {
  return randomBytes(9).toString("base64url");
}

export function isReportId(s: string): boolean {
  return /^[A-Za-z0-9_-]{12}$/.test(s);
}

export const reportStore: ReportStore = {
  async save(id, workload, result) {
    await db().insert(reports).values({
      id,
      workload,
      result,
      priceSnapshot: result.snapshotId,
      engineVersion: result.engineVersion,
    });
  },
  async get(id) {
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
  },
};

// The checks a stored row must pass before the page trusts it.
const storedSchema = z.object({
  workload: workloadSchema,
  result: z.object({
    snapshotId: z.string(),
    engineVersion: z.string(),
    lines: z.array(z.unknown()),
    totals: z.object({}),
    grade: z.object({}),
    flags: z.object({}),
  }),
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
  return report;
}
