import type { Locator, Page } from "@playwright/test";
import { createReport, expect, openForm, test } from "./fixtures";

// Runs in the "phone" project only (375 × 667, playwright.config.ts).

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

// Part 2: the accessible names of the buttons in the report page's own form
// (the lead form, between the report and the share bar), once it is there.
const REPORT_FORM_BUTTONS: string[] = [];

const buttonsAndLinks = async (scope: Locator) => [
  ...(await scope.getByRole("button").all()),
  ...(await scope.getByRole("link").all()),
];

// Each target smaller than 44 × 44 px (text buttons pass the width easily;
// an icon-sized one would not).
async function small(targets: Locator[]): Promise<string[]> {
  const found: string[] = [];
  for (const target of targets) {
    const box = await target.boundingBox();
    if (!box || box.height < 44 || box.width < 44)
      found.push(
        `${await target.textContent()}: ${box ? `${box.width} × ${box.height}` : "hidden"}`,
      );
  }
  return found;
}

test("the home page has no horizontal scroll and every form button is at least 44 × 44 px", async ({
  page,
}) => {
  await openForm(page);
  // A second line shows each line's Remove button.
  await page.getByRole("button", { name: "Add another line" }).click();
  await expect(
    page.getByRole("button", { name: "Remove line 2" }),
  ).toBeVisible();
  expect(await overflow(page)).toBe(0);
  expect(
    await small([
      ...(await buttonsAndLinks(page.locator("form"))),
      page.getByRole("button", { name: "Fill the form from this" }),
    ]),
  ).toEqual([]);
});

for (const count of [2, 10]) {
  test(`a ${count}-line report has no horizontal scroll and every share-bar control is at least 44 × 44 px`, async ({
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
    expect(
      await small([
        ...(await buttonsAndLinks(share)),
        page.getByRole("link", { name: "Grade your own LLM bill" }),
        ...REPORT_FORM_BUTTONS.map((name) =>
          page.getByRole("button", { name, exact: true }),
        ),
      ]),
    ).toEqual([]);
  });
}
