import type { Locator, Page } from "@playwright/test";
import {
  createReport,
  expect,
  leadForm,
  openForm,
  test,
  VENDOR,
} from "./fixtures";

// Runs in the "phone" project only (375 × 667, playwright.config.ts).

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

const buttonsAndLinks = async (scope: Locator) => [
  ...(await scope.getByRole("button").all()),
  ...(await scope.getByRole("link").all()),
];

// Blocks rise in as they scroll into view (components/RiseIn.tsx), at 0.97
// scale until the rise ends, so a size is read only once the block the
// target sits in has risen and come to rest.
async function atRest(target: Locator): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      target.evaluate((e) => {
        const block = e.closest("[data-rise]");
        if (!block) return true;
        const style = getComputedStyle(block);
        return (
          block.getAttribute("data-rise") === "in" &&
          style.transform === "none" &&
          style.opacity === "1"
        );
      }),
    )
    .toBe(true);
}

// Each target smaller than 44 × 44 px (text buttons pass the width easily;
// an icon-sized one would not). Controls inside the React Bits components
// (VENDOR) are left as their authors sized them and skipped here.
async function small(targets: Locator[]): Promise<string[]> {
  const found: string[] = [];
  for (const target of targets) {
    if (await target.evaluate((e, roots) => !!e.closest(roots), VENDOR))
      continue;
    await atRest(target);
    const box = await target.boundingBox();
    if (!box || box.height < 44 || box.width < 44)
      found.push(
        `${await target.textContent()}: ${box ? `${box.width} × ${box.height}` : "hidden"}`,
      );
  }
  return found;
}

test("the home page has no horizontal scroll and every button, link and FAQ question is at least 44 × 44 px", async ({
  page,
}) => {
  await openForm(page);
  // A second line shows each line's Remove button.
  await page.getByRole("button", { name: "Add another line" }).click();
  await expect(
    page.getByRole("button", { name: "Remove line 2" }),
  ).toBeVisible();
  expect(await overflow(page)).toBe(0);
  // The whole page: the form, the hero's link, the FAQ's questions (a
  // <summary> has no role Playwright can query) and the footer's links.
  expect(
    await small([
      ...(await buttonsAndLinks(page.locator("body"))),
      ...(await page.locator("summary").all()),
    ]),
  ).toEqual([]);
});

for (const count of [2, 10]) {
  test(`a ${count}-line report with its lead form has no horizontal scroll, every lead-form control is at least 44 px tall and every share-bar control at least 44 × 44 px`, async ({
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
      ]),
    ).toEqual([]);

    // The lead form: fields, the spend list and the submit button; the call
    // checkbox's target is its whole label row.
    const form = leadForm(page);
    const call = form.getByRole("checkbox");
    await expect(call).toHaveCount(1);
    const targets = [
      ...(await form.getByRole("textbox").all()),
      ...(await form.getByRole("combobox").all()),
      ...(await form.getByRole("button").all()),
      form.locator("label").filter({ has: page.getByRole("checkbox") }),
    ];
    expect(targets.length).toBeGreaterThanOrEqual(6);
    const short: string[] = [];
    for (const target of targets) {
      await atRest(target);
      const height = (await target.boundingBox())?.height ?? 0;
      if (height < 44) short.push(`${await target.textContent()}: ${height}`);
    }
    expect(short).toEqual([]);
  });
}
