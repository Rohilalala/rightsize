import type { Page } from "@playwright/test";
import {
  appInert,
  createReport,
  EFFICIENT,
  expect,
  fillLine,
  leadForm,
  REPORT_URL,
  test,
} from "./fixtures";

test("the share bar holds the canonical URL, copies it, posts it to X and LinkedIn in a new tab, and links home", async ({
  page,
  context,
  marker,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await createReport(page, [`Share ${marker}`]);
  const url = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(url).toBe(page.url());

  const share = page.getByRole("region", { name: "Share this report" });
  await expect(share.getByRole("textbox", { name: "Report link" })).toHaveValue(
    url ?? "",
  );
  await share.getByRole("button", { name: "Copy link" }).click();
  const copied = share.getByText("Link copied.");
  await expect(copied).toBeVisible();
  // Announced: the message is in a polite live region.
  await expect(copied).toHaveAttribute("aria-live", "polite");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

  for (const name of [/^Post on X/, /^Share on LinkedIn/]) {
    const link = share.getByRole("link", { name });
    const href = (await link.getAttribute("href")) ?? "";
    expect(href).toContain(`url=${encodeURIComponent(url ?? "")}`);
    expect(new URL(href).searchParams.get("url")).toBe(url);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
  }

  const own = page.getByRole("link", { name: "Grade your own LLM bill" });
  await expect(own).toBeVisible();
  await own.click();
  await expect(page).toHaveURL("/");
});

// IDs in the whole document (Next keeps earlier pages alive, hidden) and
// references from the visible page (ARIA and in-page links) to an element
// that is not there.
async function idProblems(page: Page) {
  return page.getByRole("main").evaluate((main) => {
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
    const missing = [
      ...[
        ...main.querySelectorAll("[aria-labelledby], [aria-describedby]"),
      ].flatMap((e) =>
        ["aria-labelledby", "aria-describedby"].flatMap((attr) =>
          (e.getAttribute(attr) ?? "").split(/\s+/).filter(Boolean),
        ),
      ),
      ...[...main.querySelectorAll('a[href^="#"]')].map((a) =>
        (a.getAttribute("href") ?? "").slice(1),
      ),
      // The visible page's section menu, in its header beside <main>.
      ...[
        ...(main.parentElement?.querySelectorAll(
          'nav[aria-label="Sections"] a[href^="#"]',
        ) ?? []),
      ].map((a) => (a.getAttribute("href") ?? "").slice(1)),
    ].filter((id) => !document.getElementById(id));
    return { repeated, missing };
  });
}

// Every lead link on the visible report points at that report's own form,
// which is the visible one.
async function leadLinksReachForm(page: Page, path: string) {
  const id = `${path.replace("/r/", "report-")}-save`;
  await expect(leadForm(page)).toHaveAttribute("id", id);
  const links = page.getByRole("main").getByRole("link", {
    name: /^(Book a call with Meterline|Tell me when prices drop for my stack)$/,
  });
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all())
    await expect(link).toHaveAttribute("href", `#${id}`);
}

test("going between two reports and the form never repeats an element ID, every reference on the page resolves, and each lead link reaches its own report's form", async ({
  page,
  marker,
}) => {
  const ok = { repeated: [], missing: [] };
  // A has savings ("Book a call"), B is efficient ("Tell me when prices drop").
  const a = await createReport(page, [`Report A ${marker}`]);
  expect(await idProblems(page)).toEqual(ok);
  await leadLinksReachForm(page, `/r/${a}`);

  await page.getByRole("link", { name: "Grade your own LLM bill" }).click();
  await expect(page).toHaveURL("/");
  await expect(appInert(page)).toHaveCount(0);
  expect(await idProblems(page)).toEqual(ok);

  await fillLine(page, 1, `Report B ${marker}`, EFFICIENT);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);
  const b = new URL(page.url()).pathname;
  expect(b).not.toBe(`/r/${a}`);
  await expect(
    page.getByRole("heading", { name: `Report B ${marker}` }),
  ).toBeVisible();
  expect(await idProblems(page)).toEqual(ok);
  await leadLinksReachForm(page, b);

  for (const [move, path] of [
    ["back", "/"],
    ["back", `/r/${a}`],
    ["forward", "/"],
    ["forward", b],
  ] as const) {
    await (move === "back" ? page.goBack() : page.goForward());
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("main")).toHaveCount(1);
    expect(await idProblems(page), `${move} to ${path}`).toEqual(ok);
    if (path !== "/") await leadLinksReachForm(page, path);
  }
});
