"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { engineData } from "@/data";
import {
  type CreateReportResult,
  createReportWith,
} from "@/server/create-report";
import { sendReportEmail, siteOrigin } from "@/server/email";
import { leadStore, type SaveLeadResult, saveLeadWith } from "@/server/leads";
import { checkEmailTo, checkLimit, clientIp } from "@/server/ratelimit";
import { getReport, newReportId, reportStore } from "@/server/reports";

export async function createReport(
  input: unknown,
): Promise<CreateReportResult> {
  return createReportWith(input, {
    store: reportStore,
    newId: newReportId,
    data: engineData,
    allow: async () => checkLimit("report", clientIp(await headers())),
  });
}

// The missing-origin line is logged once per process, not on every lead.
let warnedNoOrigin = false;

export async function saveLead(input: unknown): Promise<SaveLeadResult> {
  const requestHeaders = await headers();
  return saveLeadWith(input, {
    store: leadStore,
    allow: () => checkLimit("lead", clientIp(requestHeaders)),
    // ponytail: the report is read twice (here and in sendEmail); pass it
    // through if lead volume ever makes that matter.
    reportExists: async (id) => (await getReport(id)) !== null,
    allowEmailFromClient: () =>
      checkLimit("email_ip", clientIp(requestHeaders)),
    allowEmailTo: checkEmailTo,
    // The email work runs after the answer is sent (after(): supported in
    // Server Functions; best-effort, within the route's maxDuration, using
    // the platform's waitUntil on serverless:
    // node_modules/next/dist/docs/app/api-reference/functions/after.md).
    defer: after,
    sendEmail: async (to, id, kind) => {
      const report = await getReport(id);
      // NEXT_PUBLIC_SITE_URL is inlined at build time, on the server too.
      const origin = siteOrigin({
        siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
        vercelHost: process.env.VERCEL_PROJECT_PRODUCTION_URL,
        requestHost: requestHeaders.get("host"),
      });
      if (!origin && !warnedNoOrigin) {
        warnedNoOrigin = true;
        console.error(
          "Neither NEXT_PUBLIC_SITE_URL nor VERCEL_PROJECT_PRODUCTION_URL is set: no report email.",
        );
      }
      if (!report || !origin) return false;
      const { grade, totals } = report.result;
      return sendReportEmail(to, {
        reportUrl: `${origin}/r/${id}`,
        kind,
        letter: grade.letter,
        score: grade.score,
        annualSavings: totals.annualSavings,
        monthlySavings: totals.monthlySavings,
      });
    },
  });
}
