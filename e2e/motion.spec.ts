import type { Locator, Page } from "@playwright/test";
import { blockOutside, createReport, expect, openForm, test } from "./fixtures";

// Content that rises in must never stay hidden (app/globals.css, "Content
// never stays hidden"): with reduced motion it shows from the first paint,
// and when the app's scripts never load it shows by itself after 2.5 s.
// MagicBento's cells have no role; they are found inside its root by class.

const opacities = (cells: Locator) =>
  cells.evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));

// The page as it is before any script runs: every script of the app's own
// fails to load (not JavaScript switched off, so <noscript> does not apply).
async function withoutScripts(page: Page): Promise<void> {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
}

// RiseIn marks <html data-js> once the app's scripts run: absent, they did
// not, so what is visible came from the stylesheet alone.
const scriptsRan = (page: Page) =>
  page.evaluate(() => document.documentElement.dataset.js !== undefined);

test("with reduced motion, the report's summary and the home page's tiles are visible from the first paint, before any script runs", async ({
  page,
  browser,
  baseURL,
  marker,
}) => {
  const id = await createReport(page, [`Reduced ${marker}`]);
  const context = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
  });
  const outside = await blockOutside(context);
  const still = await context.newPage();
  await withoutScripts(still);
  for (const path of [`/r/${id}`, "/"]) {
    await still.goto(path);
    expect(await scriptsRan(still)).toBe(false);
    const cells = still.locator(".magic-bento .magic-bento__cell");
    expect(await cells.count()).toBeGreaterThan(0);
    expect(new Set(await opacities(cells))).toEqual(new Set(["1"]));
    // The blocks that rise in, too.
    expect(new Set(await opacities(still.locator("[data-rise]")))).toEqual(
      new Set(["1"]),
    );
  }
  await context.close();
  expect(outside, "requests to outside services").toEqual([]);
});

test("when the app's scripts never load, the report's summary still becomes visible", async ({
  page,
  browser,
  baseURL,
  marker,
}) => {
  const id = await createReport(page, [`No scripts ${marker}`]);
  const context = await browser.newContext({ baseURL });
  const outside = await blockOutside(context);
  const broken = await context.newPage();
  await withoutScripts(broken);
  await broken.goto(`/r/${id}`);
  const cells = broken.locator(".magic-bento .magic-bento__cell");
  // The intro waits for a script that never comes; the stylesheet shows the
  // cells by itself.
  await expect
    .poll(async () => new Set(await opacities(cells)), { timeout: 6_000 })
    .toEqual(new Set(["1"]));
  await expect
    .poll(async () => new Set(await opacities(broken.locator("[data-rise]"))))
    .toEqual(new Set(["1"]));
  expect(await scriptsRan(broken)).toBe(false);
  await context.close();
  expect(outside, "requests to outside services").toEqual([]);
});

test("before any script runs, the first screen of the home page is visible: the header, the headline, the call to action and the workload step", async ({
  browser,
  baseURL,
}) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 667 },
  ]) {
    const context = await browser.newContext({ baseURL, viewport });
    const outside = await blockOutside(context);
    const page = await context.newPage();
    await withoutScripts(page);
    await page.goto("/");
    expect(await scriptsRan(page)).toBe(false);
    for (const target of [
      page.getByRole("banner"),
      page.getByRole("heading", { level: 1 }),
      page.getByRole("link", { name: "Grade my LLM bill" }),
      page.getByRole("region", { name: "Add your workloads" }),
    ]) {
      const hidden = await target.evaluate((e) => {
        for (let n: Element | null = e; n; n = n.parentElement)
          if (getComputedStyle(n).opacity !== "1") return true;
        return false;
      });
      expect(hidden, `${viewport.width} px`).toBe(false);
    }
    await context.close();
    expect(outside, "requests to outside services").toEqual([]);
  }
});

test("with default motion and working scripts, tiles rise in and end fully visible", async ({
  page,
}) => {
  await openForm(page);
  await page.locator("#how").scrollIntoViewIfNeeded();
  const cells = page.locator(".magic-bento .magic-bento__cell");
  await expect
    .poll(async () => new Set(await opacities(cells)))
    .toEqual(new Set(["1"]));
});
