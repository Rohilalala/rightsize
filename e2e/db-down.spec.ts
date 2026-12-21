import { expect, fillLine, line, openForm, test, unknownId } from "./fixtures";

// The second server (playwright.config.ts): same build, database on a
// closed port. Recovery inside one process is not shown here: this server's
// database never comes back.
test.use({ baseURL: "http://localhost:3492" });

test("with the database down a report URL answers 500 and is not stored by any cache", async ({
  request,
}) => {
  const res = await request.get(`/r/${unknownId()}`);
  expect(res.status()).toBe(500);
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("with the database down Calculate shows the server-failure message in the form's alert, focused, with the typed values kept", async ({
  page,
  marker,
}) => {
  // The marker cleans up after a run whose database was not down after all.
  const label = `Outage check ${marker}`;
  await openForm(page);
  await fillLine(page, 1, label);
  await page.getByRole("button", { name: "Calculate" }).click();

  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText(
    "Something went wrong on our side. Your entries are saved in this browser; try again in a minute.",
  );
  await expect(alert).toBeFocused();
  await expect(page).toHaveURL("/");
  const l = line(page, 1);
  await expect(l.getByLabel("Label (optional)")).toHaveValue(label);
  await expect(l.getByLabel("Model", { exact: true })).toHaveValue(
    "gpt-6.3-astra",
  );
  await expect(l.getByLabel("Requests per month")).toHaveValue("100000");
});
