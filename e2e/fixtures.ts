import { randomBytes, randomUUID } from "node:crypto";
import {
  type BrowserContext,
  test as base,
  expect,
  type Locator,
  type Page,
  type Request,
} from "@playwright/test";
import postgres from "postgres";

export { expect };

export const REPORT_URL = /\/r\/[A-Za-z0-9_-]{12}$/;

// A well-formed report ID (12 base64url characters) that was never stored.
export const unknownId = () => randomBytes(9).toString("base64url");

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The browser may reach this machine only: anything else is aborted and
// listed, and the test fails after it ends.
async function blockOutside(context: BrowserContext): Promise<string[]> {
  const seen: string[] = [];
  await context.route(
    (url) => !LOCAL.has(url.hostname),
    (route) => {
      seen.push(route.request().url());
      return route.abort("blockedbyclient");
    },
  );
  return seen;
}

// Methods of the request fixture that send a request.
const SEND = new Set([
  "fetch",
  "get",
  "head",
  "post",
  "put",
  "patch",
  "delete",
]);

export const test = base.extend<
  { marker: string; outside: string[]; rawPage: Page },
  { sql: postgres.Sql }
>({
  // Raw requests reach only this machine, and see a redirect as it is
  // (status and headers of the first response), never where it leads.
  request: async ({ playwright, baseURL }, use) => {
    const context = await playwright.request.newContext({
      baseURL,
      maxRedirects: 0,
    });
    await use(
      new Proxy(context, {
        get(target, key) {
          const value: unknown = Reflect.get(target, key);
          if (typeof value !== "function" || !SEND.has(String(key)))
            return value;
          return (url: string | { url(): string }, ...rest: unknown[]) => {
            const href = typeof url === "string" ? url : url.url();
            if (!LOCAL.has(new URL(href, baseURL).hostname))
              throw new Error(`request to an outside service: ${href}`);
            return value.call(target, url, ...rest);
          };
        },
      }),
    );
    await context.dispose();
  },
  sql: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads fixture dependencies from this pattern.
    async ({}, use) => {
      const sql = postgres(process.env.DATABASE_URL ?? "", { max: 1 });
      await use(sql);
      await sql.end();
    },
    { scope: "worker" },
  ],
  outside: [
    async ({ context }, use) => {
      const seen = await blockOutside(context);
      await use(seen);
      expect(seen, "requests to outside services").toEqual([]);
    },
    { auto: true },
  ],
  // A page with JavaScript off: what the server's HTML alone shows, as a
  // crawler or link-preview bot sees it.
  rawPage: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    const seen = await blockOutside(context);
    await use(await context.newPage());
    await context.close();
    expect(seen, "requests to outside services").toEqual([]);
  },
  // The database is shared: a test counts and deletes only the reports whose
  // workload holds its own marker (put it in a line label).
  marker: async ({ sql }, use) => {
    const marker = `e2e${randomUUID().slice(0, 8)}`;
    await use(marker);
    await sql`delete from reports where position(${marker} in workload::text) > 0`;
  },
});

export async function reportsWith(
  sql: postgres.Sql,
  marker: string,
): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    select count(*)::int as n from reports
    where position(${marker} in workload::text) > 0`;
  return row?.n ?? 0;
}

// Server Action calls (createReport) the page sends, and how many have ended.
export function countActions(page: Page): { sent: number; done: number } {
  const count = { sent: 0, done: 0 };
  const isAction = (r: Request) =>
    r.method() === "POST" && !!r.headers()["next-action"];
  page.on("request", (r) => {
    if (isAction(r)) count.sent++;
  });
  const ended = (r: Request) => {
    if (isAction(r)) count.done++;
  };
  page.on("requestfinished", ended);
  page.on("requestfailed", ended);
  return count;
}

export async function openForm(page: Page): Promise<void> {
  await page.goto("/");
  // The form is inert until the saved draft is read (Calculator.tsx).
  await expect(page.locator("[inert]")).toHaveCount(0);
}

export const line = (page: Page, n: number): Locator =>
  page.getByRole("region", { name: `Line ${n}`, exact: true });

export async function fillLine(
  page: Page,
  n: number,
  label: string,
  requests = "100000",
): Promise<void> {
  const l = line(page, n);
  await l.getByLabel("Label (optional)").fill(label);
  await l.getByLabel("Provider").selectOption({ label: "OpenAI" });
  await l
    .getByLabel("Model", { exact: true })
    .selectOption({ label: "GPT-6.3 Astra" });
  await l.getByLabel("Requests per month").fill(requests);
}

// Fills one line per label, submits, and returns the new report's ID.
export async function createReport(
  page: Page,
  labels: string[],
): Promise<string> {
  await openForm(page);
  for (const [i, label] of labels.entries()) {
    if (i > 0)
      await page.getByRole("button", { name: "Add another line" }).click();
    await fillLine(page, i + 1, label);
  }
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);
  await expect(
    page.getByRole("region", { name: "LLM spend grade" }),
  ).toBeVisible();
  return new URL(page.url()).pathname.slice("/r/".length);
}

// The content of `<meta property|name="key" content="…">` in raw HTML.
export function meta(html: string, key: string): string | undefined {
  const m = html.match(
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`),
  );
  return m?.[1]?.replaceAll("&amp;", "&");
}
