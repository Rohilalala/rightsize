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
  // Hidden at first (the intro waits for a script that never comes)…
  expect(new Set(await opacities(cells))).toEqual(new Set(["0"]));
  // …then shown by the stylesheet alone.
  await expect
    .poll(async () => new Set(await opacities(cells)), { timeout: 6_000 })
    .toEqual(new Set(["1"]));
  await expect
    .poll(async () => new Set(await opacities(broken.locator("[data-rise]"))))
    .toEqual(new Set(["1"]));
  await context.close();
  expect(outside, "requests to outside services").toEqual([]);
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
