import { inspect } from "node:util";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { flagsFor } from "@/engine";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// No email ever leaves a test: the Resend client is a fake.
const { Resend, send } = vi.hoisted(() => {
  const send = vi.fn();
  const Resend = vi.fn(function (this: object) {
    return { emails: { send } };
  });
  return { Resend, send };
});
vi.mock("resend", () => ({ Resend }));

// A fresh module each test, so its once-per-process state starts clean.
async function load() {
  return import("@/server/email");
}

beforeEach(() => {
  vi.resetModules();
  send.mockReset();
  Resend.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const URL_ = "https://rightsize.example/r/abcdefghijkl";
const base = {
  reportUrl: URL_,
  kind: "save_report" as const,
  letter: "B" as const,
  score: 82,
  annualSavings: 12_345.4,
  efficient: false,
};

test("the save_report email, exactly", async () => {
  const { reportEmail } = await load();
  const email = reportEmail(base);
  expect(email.subject).toBe("Your LLM spend report: grade B");
  expect(email.text).toBe(
    [
      "Your LLM spend gets a grade of B, with a score of 82 out of 100.",
      "About $12,345 a year could be saved.",
      URL_,
      "You asked for this at rightsize.example. We will not email you about anything else, except to arrange a call if you asked for one.",
    ].join("\n\n"),
  );
});

test("the price_alert email, exactly", async () => {
  const { reportEmail } = await load();
  const email = reportEmail({ ...base, kind: "price_alert" });
  expect(email.subject).toBe(
    "Your LLM spend report and your price-drop request",
  );
  expect(email.text).toBe(
    [
      "Your LLM spend gets a grade of B, with a score of 82 out of 100.",
      "About $12,345 a year could be saved.",
      URL_,
      "You asked to be told when a price change would move this report. We keep that request with your email; price-change emails are not automated yet.",
      "You asked for this at rightsize.example. We will not email you about anything else, except to arrange a call if you asked for one.",
    ].join("\n\n"),
  );
});

// Nothing sends a price-change email yet, so no email may promise one.
test.each([
  "save_report",
  "price_alert",
] as const)("the %s email never promises a price alert", async (kind) => {
  const { reportEmail } = await load();
  const { subject, text, html } = reportEmail({ ...base, kind });
  for (const part of [subject, text, html])
    expect(part).not.toMatch(
      /we will (email|tell) you when|when prices drop for your stack/i,
    );
  if (kind === "price_alert") {
    expect(text).toContain("price-change emails are not automated yet");
    expect(html).toContain("price-change emails are not automated yet");
  }
});

test.each([
  0, 0.4,
])("an efficient result with annual savings of %s is nothing meaningful", async (annualSavings) => {
  const { reportEmail } = await load();
  const { text, html } = reportEmail({
    ...base,
    letter: "A",
    score: 100,
    annualSavings,
    efficient: true,
  });
  expect(text).toContain(
    "Your LLM spend gets a grade of A, with a score of 100 out of 100.\n\nThere is nothing meaningful left to save today.\n\n",
  );
  expect(html).toContain("There is nothing meaningful left to save today.");
  expect(text).not.toContain("$");
});

// The email follows the engine's own flag, so it can never contradict the page.
test("$30 a month at grade B is the engine's efficient case, and the email says so", async () => {
  const { reportEmail } = await load();
  const { efficient } = flagsFor(
    { monthlySavings: 30, meterlineSaving: 0 },
    "B",
  );
  expect(efficient).toBe(true);
  const { text } = reportEmail({
    ...base,
    letter: "B",
    annualSavings: 360,
    efficient,
  });
  expect(text).toContain("There is nothing meaningful left to save today.");
  expect(text).not.toContain("$360");
});

test("a result the engine does not call efficient states the savings", async () => {
  const { reportEmail } = await load();
  const { efficient } = flagsFor(
    { monthlySavings: 600, meterlineSaving: 0 },
    "C",
  );
  expect(efficient).toBe(false);
  const { text } = reportEmail({ ...base, annualSavings: 7_200, efficient });
  expect(text).toContain("About $7,200 a year could be saved.");
});

test("a large figure is whole dollars with thousands separators", async () => {
  const { reportEmail } = await load();
  const { text, html } = reportEmail({ ...base, annualSavings: 1_234_567.2 });
  expect(text).toContain("About $1,234,567 a year could be saved.");
  expect(html).toContain("About $1,234,567 a year could be saved.");
});

test("the HTML holds the link once as an href, every sentence, and nothing external", async () => {
  const { reportEmail } = await load();
  for (const kind of ["save_report", "price_alert"] as const) {
    const { text, html } = reportEmail({ ...base, kind });
    expect(html.match(/href=/g)).toHaveLength(1);
    expect(html).toContain(`href="${URL_}"`);
    for (const sentence of text.split("\n\n")) expect(html).toContain(sentence);
    expect(html).not.toMatch(/<img|<script|<link|<style|src=|url\(/i);
    for (const url of html.match(/https?:\/\/[^\s"<]+/g) ?? [])
      expect(url.startsWith("https://rightsize.example/")).toBe(true);
  }
});

test("a quote or angle bracket in the URL cannot leave the href attribute", async () => {
  const { reportEmail } = await load();
  const evil = `https://rightsize.example/r/x"><script>alert(1)</script><a href='y`;
  const { html } = reportEmail({ ...base, reportUrl: evil });
  expect(html).not.toContain("<script");
  expect(html).not.toContain('/r/x"');
  // The attribute value runs to the next double quote: it is the whole URL.
  const value = html.match(/href="([^"]*)"/)?.[1];
  expect(value).toBe(
    "https://rightsize.example/r/x&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&lt;a href=&#39;y",
  );
  expect(html.match(/<a /g)).toHaveLength(1);
});

const VERCEL = "rightsize.vercel.app";
test.each([
  [
    { siteUrl: "https://rightsize.example", requestHost: "evil.example" },
    "https://rightsize.example",
  ],
  [
    { siteUrl: "https://rightsize.example/app/", requestHost: null },
    "https://rightsize.example",
  ],
  [
    {
      siteUrl: "https://rightsize.example",
      vercelHost: VERCEL,
      requestHost: null,
    },
    "https://rightsize.example",
  ],
  [
    { siteUrl: "http://localhost:3000", requestHost: "evil.example" },
    "http://localhost:3000",
  ],
  [{ vercelHost: VERCEL, requestHost: "evil.example" }, `https://${VERCEL}`],
  [
    { siteUrl: "", vercelHost: VERCEL, requestHost: "localhost:3000" },
    `https://${VERCEL}`,
  ],
  [{ vercelHost: "not a host/", requestHost: "evil.example" }, null],
  [{ requestHost: "localhost:3000" }, "http://localhost:3000"],
  [{ requestHost: "127.0.0.1:3441" }, "http://127.0.0.1:3441"],
  [{ requestHost: "[::1]:3000" }, "http://[::1]:3000"],
  [{ requestHost: "LOCALHOST" }, "http://LOCALHOST"],
  [{ requestHost: "evil.example" }, null],
  [{ requestHost: "localhost.evil.example" }, null],
  [{ requestHost: "localhost@evil.example" }, null],
  [{ requestHost: "localhost:3000/evil" }, null],
  [{ requestHost: null }, null],
  [{ siteUrl: "", requestHost: "evil.example" }, null],
  [{ siteUrl: "not a url", requestHost: "evil.example" }, null],
  [{ siteUrl: "javascript:alert(1)", requestHost: "evil.example" }, null],
] as const)("siteOrigin(%j) is %j", async (p, expected) => {
  const { siteOrigin } = await load();
  expect(siteOrigin(p)).toBe(expected);
});

const TO = "reader@example.com";
const FROM = "Rightsize <reports@example.com>";
function configure() {
  vi.stubEnv("RESEND_API_KEY", "re_test_not_a_real_key");
  vi.stubEnv("EMAIL_FROM", FROM);
}

test.each([
  ["no key", undefined, FROM],
  ["no sender", "re_test_not_a_real_key", undefined],
  ["neither", undefined, undefined],
])("with %s, nothing is sent and one fixed line is logged per process", async (_, key, from) => {
  vi.stubEnv("RESEND_API_KEY", key);
  vi.stubEnv("EMAIL_FROM", from);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { sendReportEmail } = await load();
  await expect(sendReportEmail(TO, base)).resolves.toBe(false);
  await expect(sendReportEmail(TO, base)).resolves.toBe(false);
  expect(Resend).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledWith(
    "Email is not configured: leads are saved but no report email is sent.",
  );
});

test("an error returned by the provider is false, logged by name only", async () => {
  configure();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  send.mockResolvedValue({
    data: null,
    error: {
      name: "validation_error",
      message: `Invalid \`to\` field: ${TO}`,
      statusCode: 422,
    },
    headers: null,
  });
  const { sendReportEmail } = await load();
  await expect(sendReportEmail(TO, base)).resolves.toBe(false);
  expect(log).toHaveBeenCalledWith("Report email was not sent", {
    name: "validation_error",
  });
  expect(inspect(log.mock.calls, { depth: null })).not.toContain(TO);
});

test("a provider that throws is false, logged by name only", async () => {
  configure();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const thrown = new TypeError(`fetch failed for ${TO}`);
  send.mockRejectedValue(thrown);
  const { sendReportEmail } = await load();
  await expect(sendReportEmail(TO, base)).resolves.toBe(false);
  expect(log).toHaveBeenCalledWith("Report email was not sent", {
    name: "TypeError",
  });
  expect(inspect(log.mock.calls, { depth: null })).not.toContain(TO);
});

test("an error name that is not a plain word is not logged", async () => {
  configure();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  send.mockResolvedValue({
    data: null,
    error: { name: TO, message: TO, statusCode: 400 },
    headers: null,
  });
  const { sendReportEmail } = await load();
  await expect(sendReportEmail(TO, base)).resolves.toBe(false);
  expect(inspect(log.mock.calls, { depth: null })).not.toContain(TO);
});

test("a sent email is true, with from, to, subject, html and text", async () => {
  configure();
  send.mockResolvedValue({ data: { id: "e1" }, error: null, headers: null });
  const { reportEmail, sendReportEmail } = await load();
  await expect(sendReportEmail(TO, base)).resolves.toBe(true);
  expect(Resend).toHaveBeenCalledWith("re_test_not_a_real_key");
  expect(send).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledWith(
    { from: FROM, to: TO, ...reportEmail(base) },
    { signal: expect.any(AbortSignal) },
  );
});
