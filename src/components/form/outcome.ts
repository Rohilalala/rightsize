import type { createReport } from "@/app/actions";

type CreateReportResult = Awaited<ReturnType<typeof createReport>>;
type ErrorCode = Extract<CreateReportResult, { ok: false }>["error"];

export const MESSAGES: Record<ErrorCode, string> = {
  invalid: "Some values could not be used. Check the fields and try again.",
  rate_limited:
    "Too many reports from this network in the last hour. Try again later.",
  server:
    "Something went wrong on our side. Your entries are saved in this browser; try again in a minute.",
};

// What the form does after Calculate: open the new report, or show one
// message. A thrown call (network down, server unreachable) reads as "server".
export function reportOutcome(
  settled: CreateReportResult | { thrown: unknown },
): { navigateTo: string } | { message: string } {
  if ("thrown" in settled) return { message: MESSAGES.server };
  if (settled.ok) return { navigateTo: `/r/${settled.id}` };
  return { message: MESSAGES[settled.error] };
}
