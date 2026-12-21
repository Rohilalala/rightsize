import type { Locator, Page } from "@playwright/test";
import { createReport, expect, openForm, test } from "./fixtures";

// Runs in the "phone" project only (375 × 667, playwright.config.ts).

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

// Every button and link in `scope` that is shorter than a 44 px target.
async function shortTargets(scope: Locator): Promise<string[]> {
  const short: string[] = [];
  for (const target of [
    ...(await scope.getByRole("button").all()),
    ...(await scope.getByRole("link").all()),
  ]) {
    const box = await target.boundingBox();
    if (!box || box.height < 44)
      short.push(`${await target.textContent()}: ${box?.height ?? "hidden"}`);
  }
  return short;
}

test("the home page has no horizontal scroll and every form button is at least 44 px tall", async ({
  page,
}) => {
  await openForm(page);
  // A second line shows each line's Remove button.
  await page.getByRole("button", { name: "Add another line" }).click();
  await expect(
    page.getByRole("button", { name: "Remove line 2" }),
  ).toBeVisible();
  expect(await overflow(page)).toBe(0);
  expect(await shortTargets(page.locator("form"))).toEqual([]);
  const helper = page.getByRole("button", { name: "Fill the form from this" });
  expect((await helper.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

for (const count of [2, 10]) {
  test(`a ${count}-line report has no horizontal scroll and every share-bar control is at least 44 px tall`, async ({
    page,
    marker,
  }) => {
    test.setTimeout(60_000);
    const labels = Array.from(
      { length: count },
      (_, i) => `Line ${i + 1} ${marker}`,
    );
    await createReport(page, labels);
    await expect(
      page
        .getByRole("region", { name: "Line by line" })
        .getByRole("heading", { level: 3 }),
    ).toHaveCount(count);
    expect(await overflow(page)).toBe(0);

    const share = page.getByRole("region", { name: "Share this report" });
    expect(await shortTargets(share)).toEqual([]);
    const own = page.getByRole("link", { name: "Grade your own LLM bill" });
    expect((await own.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
}
