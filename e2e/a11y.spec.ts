import type { Page } from "@playwright/test";
import {
  createReport,
  expect,
  line,
  openForm,
  REPORT_URL,
  tabTo,
  test,
} from "./fixtures";

// Heading levels in reading order, from Playwright's accessibility snapshot.
async function headingLevels(page: Page): Promise<number[]> {
  const tree = await page.locator("body").ariaSnapshot();
  return [...tree.matchAll(/heading\b.*?\[level=(\d)\]/g)].map((m) =>
    Number(m[1]),
  );
}

async function checkStructure(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const levels = await headingLevels(page);
  expect(levels[0]).toBe(1);
  for (const [i, level] of levels.entries())
    expect(level, `heading ${i + 1} of ${levels}`).toBeLessThanOrEqual(
      (levels[i - 1] ?? 0) + 1,
    );
  // Open every <details> ("See the math"…) so the links inside count too;
  // what stays hidden (the chart drawn for the other width) is not exposed.
  await page.getByRole("main").evaluate((main) =>
    main.querySelectorAll("details").forEach((d) => {
      d.open = true;
    }),
  );
  // An aria-hidden subtree is out of the accessibility tree (the lead form's
  // honeypot), so a control there needs no name; but Tab must not reach it,
  // or a keyboard user lands on something no screen reader announces.
  for (const control of await page
    .getByRole("main")
    .locator("input, select, textarea, button, a[href]")
    .filter({ visible: true })
    .all()) {
    const hidden = await control.evaluate((e) => ({
      inside: !!e.closest('[aria-hidden="true"]'),
      tabbable:
        (e as HTMLElement).tabIndex >= 0 && !(e as HTMLInputElement).disabled,
      html: e.outerHTML.slice(0, 120),
    }));
    if (hidden.inside)
      expect(
        hidden.tabbable,
        `Tab reaches a control inside aria-hidden: ${hidden.html}`,
      ).toBe(false);
    else await expect(control).toHaveAccessibleName(/\S/);
  }
}

test("the form and a report each have one h1, no skipped heading level, and a name on every control and link", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await checkStructure(page);
  await createReport(page, [`Structure ${marker}`, `Second ${marker}`]);
  await checkStructure(page);
});

test("the main path can be completed with the keyboard alone", async ({
  page,
  marker,
}) => {
  await openForm(page);
  const l = line(page, 1);
  const label = l.getByLabel("Label (optional)");
  const provider = l.getByLabel("Provider");
  const model = l.getByLabel("Model", { exact: true });
  const requests = l.getByLabel("Requests per month");

  await tabTo(page, label);
  await page.keyboard.type(`Keyboard ${marker}`);
  await page.keyboard.press("Tab");
  await expect(provider).toBeFocused();
  // Native selects by typeahead: in macOS headless Chromium an arrow key
  // opens the system menu, which cannot be driven, and changes nothing.
  await page.keyboard.type("OpenA");
  await expect(provider).toHaveValue("openai");
  await page.keyboard.press("Tab");
  await expect(model).toBeFocused();
  await page.keyboard.type("GPT");
  await expect(model).toHaveValue("gpt-6.3-astra");
  await page.keyboard.press("Tab");
  await expect(requests).toBeFocused();
  await page.keyboard.type("50000");
  await page.keyboard.press("Shift+Tab");
  await expect(model).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(requests).toHaveValue("50000");

  // A radio group takes arrow keys.
  await tabTo(page, l.getByRole("radio", { checked: true }));
  await page.keyboard.press("ArrowUp");
  await expect(
    l.getByRole("radio", { name: /^Must stay frontier/ }),
  ).toBeChecked();

  const batch = l.getByRole("checkbox", {
    name: "Already using batch pricing",
  });
  await tabTo(page, batch);
  await page.keyboard.press("Space");
  await expect(batch).toBeChecked();

  await tabTo(page, page.getByRole("button", { name: "Calculate" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(REPORT_URL);
  await expect(
    page.getByRole("heading", { name: `Keyboard ${marker}` }),
  ).toBeVisible();

  await tabTo(
    page,
    page.getByRole("link", { name: "Grade your own LLM bill" }),
  );
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
});
