import {
  appInert,
  countActions,
  createReport,
  expect,
  fillLine,
  line,
  openForm,
  REPORT_URL,
  reportsWith,
  test,
} from "./fixtures";

const FIGURE = /^(\$[\d,]+(\.\d\d)?|<\$0\.01)$/;

test("one hand-filled line opens a report with a grade letter, a score and the three headline figures", async ({
  page,
  marker,
}) => {
  await createReport(page, [`Support bot ${marker}`]);

  const grade = page.getByRole("region", { name: "LLM spend grade" });
  // Read aloud as one sentence; shown as a letter badge and "score / 100".
  const said = await grade
    .getByText(/^Grade [ABCDF], \d{1,3} out of 100$/)
    .textContent();
  const [, letter, score] = said?.match(/Grade (\w), (\d+)/) ?? [];
  await expect(grade.getByText(letter ?? "?", { exact: true })).toBeVisible();
  await expect(grade.getByText(`${score} / 100`)).toBeVisible();

  await expect(grade.getByRole("term")).toHaveCount(3);
  expect((await grade.getByRole("term").allTextContents()).sort()).toEqual([
    "Annual savings",
    "Current monthly spend",
    "Optimised monthly spend",
  ]);
  for (const value of await grade.getByRole("definition").allTextContents())
    expect(value).toMatch(FIGURE);
});

test("a report lists every line under the label typed, shown as text and never as markup", async ({
  page,
  marker,
}) => {
  const markup = `<b>bold</b> & "quotes" ${marker}`;
  const plain = `Nightly tagging ${marker}`;
  await createReport(page, [markup, plain]);

  const lines = page.getByRole("region", { name: "Line by line" });
  await expect(lines.getByRole("heading", { level: 3 })).toHaveText([
    markup,
    plain,
  ]);
  await expect(page.locator("main b")).toHaveCount(0);
});

test.describe("one report per submission", () => {
  test("two fast clicks on Calculate store one report", async ({
    page,
    sql,
    marker,
  }) => {
    const actions = countActions(page);
    await openForm(page);
    await fillLine(page, 1, `Double click ${marker}`);
    expect(await reportsWith(sql, marker)).toBe(0);

    await page.getByRole("button", { name: "Calculate" }).dblclick();
    await expect(page).toHaveURL(REPORT_URL);

    // Every call sent has been answered, so every insert has happened.
    await expect.poll(() => actions.done).toBe(actions.sent);
    expect(await reportsWith(sql, marker)).toBe(1);
    expect(actions.sent).toBe(1);
  });

  test("Enter pressed twice in a field stores one report", async ({
    page,
    sql,
    marker,
  }) => {
    const actions = countActions(page);
    await openForm(page);
    await fillLine(page, 1, `Double enter ${marker}`);
    expect(await reportsWith(sql, marker)).toBe(0);

    await line(page, 1).getByLabel("Requests per month").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(REPORT_URL);

    // Every call sent has been answered, so every insert has happened.
    await expect.poll(() => actions.done).toBe(actions.sent);
    expect(await reportsWith(sql, marker)).toBe(1);
    expect(actions.sent).toBe(1);
  });
});

test("Back from a report shows the form as typed, and a reload restores the saved draft", async ({
  page,
  marker,
}) => {
  const label = `Back button ${marker}`;
  await createReport(page, [label]);

  const typed = async () => {
    const l = line(page, 1);
    await expect(l.getByLabel("Label (optional)")).toHaveValue(label);
    await expect(l.getByLabel("Provider")).toHaveValue("openai");
    await expect(l.getByLabel("Model", { exact: true })).toHaveValue(
      "gpt-6.3-astra",
    );
    await expect(l.getByLabel("Requests per month")).toHaveValue("100000");
  };

  await page.goBack();
  await expect(page).toHaveURL("/");
  await typed();

  await page.reload();
  await expect(appInert(page)).toHaveCount(0);
  await typed();
});

// The form checks a line before anything is sent: it shows the error at the
// field and moves focus there (WorkloadForm.tsx). The form's alert
// (#form-error) is only for the server's answers; see db-down.spec.ts.
test("an invalid line is caught in the browser: its field shows the error and takes focus, typed values stay, nothing is stored", async ({
  page,
  sql,
  marker,
}) => {
  const actions = countActions(page);
  const label = `Invalid ${marker}`;
  await openForm(page);
  await fillLine(page, 1, label, { requests: "" });
  await page.getByRole("button", { name: "Calculate" }).click();

  const requests = line(page, 1).getByLabel("Requests per month");
  await expect(requests).toBeFocused();
  await expect(requests).toHaveAttribute("aria-invalid", "true");
  await expect(requests).toHaveAccessibleDescription(
    /Enter requests per month/,
  );
  await expect(
    line(page, 1).getByText("Enter requests per month"),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(line(page, 1).getByLabel("Label (optional)")).toHaveValue(label);
  await expect(line(page, 1).getByLabel("Model", { exact: true })).toHaveValue(
    "gpt-6.3-astra",
  );

  expect(actions.sent).toBe(0);
  expect(await reportsWith(sql, marker)).toBe(0);
});

test("without an AI key the helper says it is switched off, and the manual form still makes a report", async ({
  page,
  marker,
}) => {
  await openForm(page);
  // The helper is a closed row until opened.
  await page.getByRole("button", { name: "Open the description box" }).click();
  await page
    .getByRole("textbox", { name: /describe your workload/i })
    .fill("A support bot on a frontier model, about 40k chats a month.");
  const answer = page.waitForResponse("**/api/intake");
  await page.getByRole("button", { name: "Fill the form from this" }).click();
  expect(await (await answer).json()).toEqual({
    ok: false,
    reason: "disabled",
  });
  // The sliders' readouts are status outputs too.
  await expect(
    page.getByRole("status").filter({ hasText: "AI helper" }),
  ).toHaveText(
    "The AI helper is switched off right now. The form below works without it.",
  );

  await fillLine(page, 1, `After helper ${marker}`);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);
  await expect(
    page.getByRole("region", { name: "LLM spend grade" }),
  ).toBeVisible();
});

test("the main path logs no console error or warning and no same-origin request fails", async ({
  page,
  marker,
  baseURL,
}) => {
  const problems: string[] = [];
  const ours = (url: string) => new URL(url).origin === baseURL;
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("requestfailed", (r) => {
    const error = r.failure()?.errorText;
    // Ignored: an RSC or prefetch request (header `rsc` or
    // `next-router-prefetch`) that a navigation cancelled (net::ERR_ABORTED).
    const h = r.headers();
    if (error === "net::ERR_ABORTED" && (h.rsc || h["next-router-prefetch"]))
      return;
    if (ours(r.url())) problems.push(`failed: ${r.url()} ${error}`);
  });
  page.on("response", (r) => {
    if (ours(r.url()) && r.status() >= 400)
      problems.push(`${r.status()}: ${r.url()}`);
  });

  await createReport(page, [`Clean console ${marker}`]);
  await page.getByRole("link", { name: "Grade your own LLM bill" }).click();
  await expect(page).toHaveURL("/");
  await expect(appInert(page)).toHaveCount(0);

  expect(problems).toEqual([]);
});

// The engine's long-prompt rule as a visitor meets it: Claude Haiku 5.5
// charges more past its prompt threshold, so a 150,000-token summarisation
// line on Claude Sonnet 5.5 is never sent there; GPT-6 Luna is cheapest.
test("a long-prompt line is not moved to a model past its price band", async ({
  page,
  marker,
}) => {
  const label = `Long prompts ${marker}`;
  await openForm(page);
  const l = line(page, 1);
  await l.getByLabel("Label (optional)").fill(label);
  await l.getByLabel("Provider").selectOption({ label: "Anthropic" });
  await l
    .getByLabel("Model", { exact: true })
    .selectOption({ label: "Claude Sonnet 5.5" });
  await l.getByLabel("Requests per month").fill("10000");
  await l.getByLabel("Task type").selectOption({ label: "Summarisation" });
  await l.getByRole("radio", { name: /^Cheapest that works/ }).check();
  await l.getByLabel("Average input tokens per request").fill("150000");
  await l.getByLabel("Average output tokens per request").fill("1000");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);

  const card = page.getByRole("region", { name: label });
  await expect(card).toContainText(
    "Switch from Claude Sonnet 5.5 to GPT-6 Luna",
  );
  await expect(card).not.toContainText("Haiku");
});
