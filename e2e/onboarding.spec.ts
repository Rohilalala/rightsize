import { randomUUID } from "node:crypto";
import { expect, fillLine, line, openForm, REPORT_URL, test } from "./fixtures";

// The workload step's rows (WorkloadForm.tsx): which open, and what a closed
// one hides. Open state is view state; the saved draft keeps its shape.

test("a closed row keeps its values but its fields leave the tab order and the accessibility tree; its summary says the rest", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Closed ${marker}`);
  await page.getByRole("button", { name: "Add another workload" }).click();
  // Just added: open.
  await expect(line(page, 2).getByLabel("Label (optional)")).toBeVisible();

  const done = page.getByRole("button", { name: "Done with workload 1" });
  await expect(done).toHaveAttribute("aria-expanded", "true");
  await done.click();
  const edit = page.getByRole("button", { name: "Edit workload 1" });
  await expect(edit).toHaveAttribute("aria-expanded", "false");
  const label = line(page, 1).getByLabel("Label (optional)");
  await expect(label).toBeHidden();
  expect(
    await label.evaluate((e) => {
      (e as HTMLElement).focus();
      return document.activeElement === e;
    }),
  ).toBe(false);
  await expect(line(page, 1)).toContainText(`Closed ${marker}`);
  await expect(line(page, 1)).toContainText("GPT-6.3 Astra");
  await expect(line(page, 1)).toContainText("100,000 requests a month");
  await expect(line(page, 1)).toContainText("2 values to check");

  await edit.click();
  await expect(label).toHaveValue(`Closed ${marker}`);
});

test("Calculate with an error in a closed row opens that row and focuses the field", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Error ${marker}`, { requests: "" });
  await page.getByRole("button", { name: "Add another workload" }).click();
  await fillLine(page, 2, `Second ${marker}`);
  await page.getByRole("button", { name: "Done with workload 1" }).click();
  await expect(line(page, 1).getByLabel("Requests per month")).toBeHidden();

  await page.getByRole("button", { name: "Calculate" }).click();
  const requests = line(page, 1).getByLabel("Requests per month");
  await expect(requests).toBeVisible();
  await expect(requests).toBeFocused();
  await expect(requests).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL("/");
});

test("every line the plain-English helper fills opens for review", async ({
  page,
}) => {
  const lineFrom = (label: string) => ({
    id: randomUUID(),
    label,
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    task: "chat",
    quality: "good_enough",
    inputTokens: 1_500,
    outputTokens: 400,
    cachedPrefixShare: 0,
    batchableShare: 0,
    usesCaching: false,
    usesBatch: false,
    inferred: [],
  });
  // The helper's answer, as /api/intake gives it, without an AI key.
  await page.route("**/api/intake", (route) =>
    route.fulfill({
      json: { ok: true, lines: [lineFrom("Bot"), lineFrom("Tagger")] },
    }),
  );
  await openForm(page);
  await page.getByRole("button", { name: "Open the description box" }).click();
  await page
    .getByRole("textbox", { name: /describe your workload/i })
    .fill("A support bot and a nightly tagger.");
  await page.getByRole("button", { name: "Fill the form from this" }).click();

  // They replaced the untouched first line; both are open, complete or not.
  for (const [n, label] of [
    [1, "Bot"],
    [2, "Tagger"],
  ] as const)
    await expect(line(page, n).getByLabel("Label (optional)")).toHaveValue(
      label,
    );
});

test("after a reload, complete rows of two or more may be closed, and every value is kept", async ({
  page,
  marker,
}) => {
  const labels = [`Reload A ${marker}`, `Reload B ${marker}`];
  await openForm(page);
  await fillLine(page, 1, labels[0]);
  await page.getByRole("button", { name: "Add another workload" }).click();
  await fillLine(page, 2, labels[1]);
  await page.reload();
  // Default token counts are unconfirmed, so both rows open again.
  for (const [i, label] of labels.entries())
    await expect(line(page, i + 1).getByLabel("Label (optional)")).toHaveValue(
      label,
    );
  // And the form still makes the report.
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);
});
