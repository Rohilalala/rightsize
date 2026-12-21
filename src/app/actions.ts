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
    allow: async () => true, // per-IP rate limiting is wired in a later task
  });
}
