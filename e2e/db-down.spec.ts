import {
  createReport,
  expect,
  fillLine,
  line,
  openForm,
  test,
  unknownId,
} from "./fixtures";

// The second server (playwright.config.ts): same build, database on a
// closed port. Recovery inside one process is not shown here: this server's
// database never comes back.
const DOWN = "http://localhost:3492";
test.use({ baseURL: DOWN });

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
  await expect(l.getByLabel("Requests per month")).toHaveValue("100,000");
});

// How the framework and this design behave, accepted (not a defect): a report
// made through :3491 is in the page cache both servers read from (.next);
// link-preview bots get a fresh render instead (http.spec.ts, AGENTS), and
// with the database down that render fails.
test.describe("with the database down", () => {
  test.use({ baseURL: "http://localhost:3491" });

  test("during a database outage a person gets the cached report and a link-preview bot gets a 500 that is not cached", async ({
    page,
    request,
    marker,
  }) => {
    const label = `Cached before outage ${marker}`;
    const path = `/r/${await createReport(page, [label])}`;
    // :3492 finds the page once :3491 has written it to .next.
    await expect
      .poll(async () => (await request.get(DOWN + path)).status())
      .toBe(200);
    const person = await request.get(DOWN + path);
    expect(person.headers()["x-nextjs-cache"]).toBe("HIT");
    expect(await person.text()).toContain(label);

    const bot = await request.get(DOWN + path, {
      headers: { "user-agent": "Twitterbot/1.0" },
    });
    expect(bot.status()).toBe(500);
    expect(bot.headers()["cache-control"]).toContain("no-store");
    expect(bot.headers()["x-nextjs-cache"]).toBeUndefined();
  });
});
