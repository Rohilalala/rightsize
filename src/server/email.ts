import "server-only";
import { Resend } from "resend";
import { EFFICIENT_BELOW, type Letter } from "@/engine";
import type { Lead } from "@/schema/workload";

const NOT_CONFIGURED =
  "Email is not configured: leads are saved but no report email is sent.";

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );

// Built only from the report's numbers and its URL: nothing the visitor typed
// (company, role, a line's label) is ever in the email.
export function reportEmail(p: {
  reportUrl: string;
  kind: Lead["kind"];
  letter: Letter;
  score: number;
  annualSavings: number;
  // The stored result's monthly savings, judged by the page's own threshold
  // (EFFICIENT_BELOW): under it the page says efficient or not worth your
  // time; from it the page states what is left, an A included ("Nearly
  // efficient"). Never `flags.efficient`, which is true for every A.
  monthlySavings: number;
}): { subject: string; html: string; text: string } {
  const sentences = [
    `Your LLM spend gets a grade of ${p.letter}, with a score of ${p.score} out of 100.`,
    p.monthlySavings < EFFICIENT_BELOW
      ? "There is nothing meaningful left to save today."
      : `About $${Math.round(p.annualSavings).toLocaleString("en-US")} a year could be saved.`,
  ];
  const after = [
    ...(p.kind === "price_alert"
      ? [
          // A stored request: nothing sends price-change emails yet.
          "You asked to be told when a price change would move this report. We keep that request with your email; price-change emails are not automated yet.",
        ]
      : []),
    `You asked for this at ${new URL(p.reportUrl).host}. We will not email you about anything else, except about the call, if you asked for one. If you did not ask for this, someone typed your address by mistake; you can ignore this email.`,
  ];
  const para = (s: string, style = "margin:0 0 16px") =>
    `<p style="${style}">${escapeHtml(s)}</p>`;
  const url = escapeHtml(p.reportUrl);
  const html = [
    "<div style=\"font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#16181d\">",
    ...sentences.map((s) => para(s)),
    `<p style="margin:0 0 16px"><a href="${url}" style="color:#0f766e">${url}</a></p>`,
    ...after.map((s, i) =>
      i === after.length - 1
        ? para(s, "margin:0;font-size:14px;color:#5b616e")
        : para(s),
    ),
    "</div>",
  ].join("\n");
  return {
    subject:
      p.kind === "price_alert"
        ? "Your LLM spend report and your price-drop request"
        : `Your LLM spend report: grade ${p.letter}`,
    html,
    text: [...sentences, p.reportUrl, ...after].join("\n\n"),
  };
}

// The origin for links in emails, the first that applies:
// 1. NEXT_PUBLIC_SITE_URL, when it is an http(s) URL;
// 2. https:// + VERCEL_PROJECT_PRODUCTION_URL, a bare host the platform sets
//    (Next's metadata fallback reads it the same way:
//    node_modules/next/dist/lib/metadata/resolvers/resolve-url.js);
// 3. the request's Host header, but only when it names this machine.
// A client sets its own Host (and X-Forwarded-Host) on a direct request, so
// any other host would let anyone have us email a link to their server; a
// loopback host only ever points at the reader's own machine.
export function siteOrigin(p: {
  siteUrl?: string;
  vercelHost?: string;
  requestHost: string | null;
}): string | null {
  for (const candidate of [
    p.siteUrl,
    p.vercelHost && `https://${p.vercelHost}`,
  ]) {
    try {
      const url = new URL(candidate || "");
      if (url.protocol === "https:" || url.protocol === "http:")
        return url.origin;
    } catch {
      // Missing or not a URL: try the next.
    }
  }
  const host = p.requestHost;
  return host && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)
    ? `http://${host}`
    : null;
}

// A provider error code ("validation_error") or class name ("TypeError");
// anything else is not logged, since a message can quote the address.
const nameOf = (name: unknown) =>
  typeof name === "string" && /^[A-Za-z_]+$/.test(name) ? name : "unknown";

let client: Resend | undefined;
let warned = false;

// True only when the provider accepted the email. Never throws.
export async function sendReportEmail(
  to: string,
  p: Parameters<typeof reportEmail>[0],
): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (!warned) console.error(NOT_CONFIGURED);
    warned = true;
    return false;
  }
  try {
    // node_modules/resend/readme.md: `new Resend(key)`; `emails.send` returns
    // `{ data, error }` and reports API and network failures in `error`
    // instead of throwing ("Request options": an aborted request also comes
    // back as an error, or throws).
    client ??= new Resend(key);
    const { error } = await client.emails.send(
      { from, to, ...reportEmail(p) },
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!error) return true;
    console.error("Report email was not sent", { name: nameOf(error.name) });
  } catch (e) {
    console.error("Report email was not sent", {
      name: nameOf(e instanceof Error ? e.name : undefined),
    });
  }
  return false;
}
