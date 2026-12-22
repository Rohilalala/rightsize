import { expect, fillLine, line, openForm, test } from "./fixtures";

test("a typed number is read as written, and what cannot be read is refused under the field", async ({
  page,
}) => {
  await openForm(page);
  const requests = line(page, 1).getByLabel("Requests per month");
  for (const [typed, shown] of [
    ["40.000", "40,000"],
    ["40k", "40,000"],
    ["1.5M", "1,500,000"],
  ] as const) {
    await requests.fill(typed);
    // Kept as typed, with the number understood under it.
    await expect(requests).toHaveValue(typed);
    await expect(requests).toHaveAccessibleDescription(
      `${shown} requests a month`,
    );
    await requests.blur();
    await expect(requests).toHaveValue(shown);
  }
  for (const [typed, error] of [
    ["1.25", "Enter a whole number, such as 40,000 or 40k."],
    ["99999999999", "Enter at most 10,000,000,000."],
  ] as const) {
    await requests.fill(typed);
    await requests.blur();
    await expect(requests).toHaveAccessibleDescription(error);
    await expect(requests).toHaveValue(typed);
    await expect(requests).toHaveAttribute("aria-invalid", "true");
  }
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL("/");
});

test("the mouse wheel leaves a focused number field alone", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Wheel ${marker}`);
  const requests = line(page, 1).getByLabel("Requests per month");
  await requests.focus();
  await requests.hover();
  const before = await requests.inputValue();
  await page.mouse.wheel(0, 120);
  await page.mouse.wheel(0, 120);
  // The wheel event is handled on a later frame than the call returns.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => done(null))),
  );
  await expect(requests).toHaveValue(before);
});
