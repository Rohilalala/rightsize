import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import type { Workload } from "@/schema/workload";
import { reportEmail } from "@/server/email";

// The wiring in actions.ts, with the real clientIp, siteOrigin and
// saveLeadWith; only the request, the limiters, the stores and the email
// provider are fakes.
vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  db: () => {
    throw new Error("tests must not touch the database");
  },
}));
const h = vi.hoisted(() => ({
  headers: new Headers(),
  checkLimit: vi.fn(async (_kind: string, _ip: string) => true),
  checkEmailTo: vi.fn(async (_to: string) => true),
  getReport: vi.fn(),
  saveReport: vi.fn(async () => {}),
  saveLead: vi.fn(async () => {}),
  unsentId: vi.fn(async () => "lead-1" as string | null),
  markEmailed: vi.fn(async () => {}),
  // Work handed to `after`, started at once and awaited by `settle`.
  after: vi.fn((_work: () => Promise<void>) => {}),
  deferred: [] as Promise<void>[],
  sendReportEmail: vi.fn(async (_to: string, _p: object) => true),
}));
vi.mock("next/headers", () => ({ headers: async () => h.headers }));
vi.mock("next/server", () => ({ after: h.after }));
vi.mock("@/server/ratelimit", async (original) => ({
  ...(await original<typeof import("@/server/ratelimit")>()),
  checkLimit: h.checkLimit,
  checkEmailTo: h.checkEmailTo,
}));
vi.mock("@/server/reports", async (original) => ({
  ...(await original<typeof import("@/server/reports")>()),
  getReport: h.getReport,
  reportStore: { save: h.saveReport, get: vi.fn() },
}));
vi.mock("@/server/leads", async (original) => ({
  ...(await original<typeof import("@/server/leads")>()),
  leadStore: {
    save: h.saveLead,
    unsentId: h.unsentId,
    markEmailed: h.markEmailed,
  },
}));
vi.mock("@/server/email", async (original) => ({
  ...(await original<typeof import("@/server/email")>()),
  sendReportEmail: h.sendReportEmail,
}));

// A fresh module each test, so its once-per-process state starts clean.
async function load() {
  vi.resetModules();
  return import("@/app/actions");
}
const settle = () => Promise.all(h.deferred.splice(0));

const ID = "abcdefghijkl";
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
const result = runEngine(workload, engineData);
const storedWith = (efficient: boolean) => ({
  workload,
  result: { ...result, flags: { ...result.flags, efficient } },
  createdAt: new Date("2026-12-21T00:00:00Z"),
});
const lead = {
  email: "ana@example.com",
  kind: "save_report",
  wantsCall: false,
  reportId: ID,
  website: "",
};

beforeEach(() => {
  for (const fn of [
    h.checkLimit,
    h.checkEmailTo,
    h.getReport,
    h.saveReport,
    h.saveLead,
    h.unsentId,
    h.markEmailed,
    h.sendReportEmail,
    h.after,
  ])
    fn.mockClear();
  h.after.mockImplementation((work) => {
    h.deferred.push(work());
  });
  h.headers = new Headers({
    "x-forwarded-for": "2001:db8:abcd:12::7, 10.0.0.1",
    "x-real-ip": "198.51.100.99",
    host: "rightsize.example",
  });
  h.getReport.mockResolvedValue(storedWith(false));
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://rightsize.example");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// The key clientIp gives the first x-forwarded-for entry (an IPv6 /64).
const IP_KEY = "2001:db8:abcd:12::/64";

test("createReport checks the report limit, keyed by the client's IP", async () => {
  const { createReport } = await load();
  await expect(createReport(workload)).resolves.toMatchObject({ ok: true });
  expect(h.checkLimit.mock.calls).toEqual([["report", IP_KEY]]);
});

test("saveLead answers { ok: true } and runs the email work through after()", async () => {
  const { saveLead } = await load();
  await expect(saveLead(lead)).resolves.toStrictEqual({ ok: true });
  expect(h.after).toHaveBeenCalledOnce();
  await settle();
  expect(h.sendReportEmail).toHaveBeenCalledOnce();
  expect(h.markEmailed).toHaveBeenCalledExactlyOnceWith("lead-1");
});

test("saveLead checks the lead limit and the email limits, keyed by the client's IP", async () => {
  const { saveLead } = await load();
  await saveLead(lead);
  await settle();
  // The lead limit, then (after the answer) the client's email limit, both
  // by IP; then the recipient's limits, by address.
  expect(h.checkLimit.mock.calls).toEqual([
    ["lead", IP_KEY],
    ["email_ip", IP_KEY],
  ]);
  expect(h.checkEmailTo.mock.calls).toEqual([["ana@example.com"]]);
});

test("an unknown report ID is invalid: nothing saved, nothing deferred", async () => {
  h.getReport.mockResolvedValue(null);
  const { saveLead } = await load();
  await expect(saveLead(lead)).resolves.toEqual({
    ok: false,
    error: "invalid",
  });
  expect(h.getReport).toHaveBeenCalledWith(ID);
  expect(h.saveLead).not.toHaveBeenCalled();
  expect(h.after).not.toHaveBeenCalled();
});

test("the email carries the stored result's figures and its monthly savings", async () => {
  const { saveLead } = await load();
  await saveLead(lead);
  await settle();
  expect(h.sendReportEmail.mock.calls).toEqual([
    [
      "ana@example.com",
      {
        reportUrl: `https://rightsize.example/r/${ID}`,
        kind: "save_report",
        letter: result.grade.letter,
        score: result.grade.score,
        annualSavings: result.totals.annualSavings,
        monthlySavings: result.totals.monthlySavings,
      },
    ],
  ]);
});

// The engine flags every A as efficient; the page still says "Nearly
// efficient: … is still left to save" for this one, so the email must not
// say nothing is left.
test("a stored A with $1,500 a month left gets an email that states the savings", async () => {
  h.getReport.mockResolvedValue({
    ...storedWith(true),
    result: {
      ...result,
      grade: { ...result.grade, letter: "A", score: 90 },
      flags: { ...result.flags, efficient: true },
      totals: {
        ...result.totals,
        monthlySavings: 1_500,
        annualSavings: 18_000,
      },
    },
  });
  const { saveLead } = await load();
  await saveLead(lead);
  await settle();
  const sent = h.sendReportEmail.mock.calls[0]?.[1] as Parameters<
    typeof reportEmail
  >[0];
  const { text } = reportEmail(sent);
  expect(text).toContain("About $18,000 a year could be saved.");
  expect(text).not.toContain("nothing meaningful");
});

test("without a site URL the Vercel production host is used, never the Host header", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "rightsize.vercel.app");
  h.headers.set("host", "evil.example");
  const { saveLead } = await load();
  await saveLead(lead);
  await settle();
  expect(h.sendReportEmail.mock.calls[0]?.[1]).toMatchObject({
    reportUrl: `https://rightsize.vercel.app/r/${ID}`,
  });
});

test("with neither variable, a Host other than localhost sends nothing and logs once", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);
  h.headers.set("host", "evil.example");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { saveLead } = await load();
  await expect(saveLead(lead)).resolves.toStrictEqual({ ok: true });
  await expect(saveLead(lead)).resolves.toStrictEqual({ ok: true });
  await settle();
  expect(h.sendReportEmail).not.toHaveBeenCalled();
  expect(h.markEmailed).not.toHaveBeenCalled();
  expect(log.mock.calls).toEqual([
    [
      "Neither NEXT_PUBLIC_SITE_URL nor VERCEL_PROJECT_PRODUCTION_URL is set: no report email.",
    ],
  ]);
});

test("with neither variable, a localhost Host is used", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);
  h.headers.set("host", "localhost:3000");
  const { saveLead } = await load();
  await saveLead(lead);
  await settle();
  expect(h.sendReportEmail.mock.calls[0]?.[1]).toMatchObject({
    reportUrl: `http://localhost:3000/r/${ID}`,
  });
});
