"use server";

import { engineData } from "@/data";
import {
  type CreateReportResult,
  createReportWith,
} from "@/server/create-report";
import { newReportId, reportStore } from "@/server/reports";

export async function createReport(
  input: unknown,
): Promise<CreateReportResult> {
  return createReportWith(input, {
    store: reportStore,
    newId: newReportId,
    data: engineData,
    // Placeholder, closed in production: the per-IP limiter replaces it in the
    // next task. No client component may import this action before then.
    allow: async () => process.env.NODE_ENV !== "production",
  });
}
