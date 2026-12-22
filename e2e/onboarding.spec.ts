import { randomUUID } from "node:crypto";
import {
  expect,
  fillLine,
  line,
  openForm,
  REPORT_URL,
  reportsWith,
  test,
} from "./fixtures";

// The workload step's rows (WorkloadForm.tsx): which open, and what a closed
// one hides. Open state is view state; the saved draft keeps its shape.

test("the Label field says it is shown on the public report", async ({
  page,
}) => {
  await openForm(page);
  await expect(
    line(page, 1).getByLabel("Label (optional)"),
  ).toHaveAccessibleDescription(
    "Shown on the public report, so leave out anything private.",
  );
});

test("a closed row keeps its values but its fields leave the tab order and the accessibility tree; its summary says the rest", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Closed ${marker}`);
  await page.getByRole("button", { name: "Add another line" }).click();
  // Just added: open.
  await expect(line(page, 2).getByLabel("Label (optional)")).toBeVisible();

  const done = page.getByRole("button", { name: "Done with line 1" });
  await expect(done).toHaveAttribute("aria-expanded", "true");
  await done.click();
  const edit = page.getByRole("button", { name: "Edit line 1" });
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
  await expect(label).toBeVisible();
  await expect(label).toHaveValue(`Closed ${marker}`);
});

test("Calculate with an error in a closed row opens that row and focuses the field", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Error ${marker}`, { requests: "" });
  await page.getByRole("button", { name: "Add another line" }).click();
  await fillLine(page, 2, `Second ${marker}`);
  await page.getByRole("button", { name: "Done with line 1" }).click();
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

  // They replaced the untouched first line; both are open (their fields
  // visible, not only present), complete or not.
  for (const [n, label] of [
    [1, "Bot"],
    [2, "Tagger"],
  ] as const) {
    const field = line(page, n).getByLabel("Label (optional)");
    await expect(field).toBeVisible();
    await expect(field).toHaveValue(label);
  }
});

test("after a reload, complete rows of two or more may be closed, and every value is kept", async ({
  page,
  marker,
}) => {
  const labels = [`Reload A ${marker}`, `Reload B ${marker}`];
  await openForm(page);
  await fillLine(page, 1, labels[0]);
  await page.getByRole("button", { name: "Add another line" }).click();
  await fillLine(page, 2, labels[1]);
  await page.reload();
  // Default token counts are unconfirmed, so both rows open again.
  for (const [i, label] of labels.entries()) {
    const field = line(page, i + 1).getByLabel("Label (optional)");
    await expect(field).toBeVisible();
    await expect(field).toHaveValue(label);
  }
  // And the form still makes the report.
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL);
});

test("a line left alone opens and stays open when another line is added", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Alone ${marker}`);
  await page.getByRole("button", { name: "Add another line" }).click();
  await page.getByRole("button", { name: "Done with line 1" }).click();
  await expect(line(page, 1).getByLabel("Label (optional)")).toBeHidden();

  await page.getByRole("button", { name: "Remove line 2" }).click();
  const label = line(page, 1).getByLabel("Label (optional)");
  await expect(label).toBeVisible();
  await page.getByRole("button", { name: "Add another line" }).click();
  await expect(label).toBeVisible();
  await expect(label).toHaveValue(`Alone ${marker}`);
});

test("the helper's row is locked only while it reads, says why, and closes after an answer or a failure with focus on its toggle", async ({
  page,
}) => {
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/intake", async (route) => {
    await answered;
    await route.fulfill({ json: { ok: false, reason: "disabled" } });
  });
  await openForm(page);
  await page.getByRole("button", { name: "Open the description box" }).click();
  const text = page.getByRole("textbox", { name: /describe your workload/i });
  await text.fill("A support bot.");
  await page.getByRole("button", { name: "Fill the form from this" }).click();

  // Reading: Close is unavailable and says why.
  const close = page.getByRole("button", { name: "Close the description box" });
  await expect(close).toHaveAttribute("aria-disabled", "true");
  await expect(close).toHaveAccessibleDescription(
    "Wait for the AI helper to finish.",
  );
  // aria-disabled, so Playwright would not click it: press it as a keyboard
  // user can.
  await close.press("Enter");
  await expect(text).toBeVisible();

  // An answer (here a failure) is showing: Close works, dismisses it, and
  // leaves focus on the toggle.
  answer();
  const status = page.getByRole("status").filter({ hasText: "AI helper" });
  await expect(status).toHaveText(
    "The AI helper is switched off right now. The form below works without it.",
  );
  await expect(close).not.toHaveAttribute("aria-disabled", "true");
  await close.click();
  await expect(text).toBeHidden();
  const reopen = page.getByRole("button", { name: "Open the description box" });
  await expect(reopen).toBeFocused();

  // Reopened: the typed text, no stale message.
  await reopen.click();
  await expect(text).toHaveValue("A support bot.");
  await expect(
    page.getByRole("status").filter({ hasText: "AI helper" }),
  ).toHaveCount(0);

  // The browser's own "empty" failure closes the same way.
  await text.fill("");
  await page.getByRole("button", { name: "Fill the form from this" }).click();
  await expect(
    page.getByText("Type a description first, or fill the form below."),
  ).toBeVisible();
  await close.click();
  await expect(text).toBeHidden();
  await expect(reopen).toBeFocused();
});

test("closing the helper after it fills the form keeps focus on its toggle", async ({
  page,
}) => {
  await page.route("**/api/intake", (route) =>
    route.fulfill({
      json: {
        ok: true,
        lines: [
          {
            id: randomUUID(),
            label: "Bot",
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
          },
        ],
      },
    }),
  );
  await openForm(page);
  await page.getByRole("button", { name: "Open the description box" }).click();
  await page
    .getByRole("textbox", { name: /describe your workload/i })
    .fill("A support bot.");
  await page.getByRole("button", { name: "Fill the form from this" }).click();
  const filled = page.getByText(/^Found 1 line\./);
  await expect(filled).toBeFocused();
  // Close activated while the message keeps focus (as a screen reader can
  // activate a control without moving focus to it).
  await page
    .getByRole("button", { name: "Close the description box" })
    .dispatchEvent("click");
  await expect(
    page.getByRole("button", { name: "Open the description box" }),
  ).toBeFocused();
  await expect(filled).toBeHidden();
});

test("a request that does not fit a real model's context window is an error at the token fields that names the model and the window, and Calculate stays on the form", async ({
  page,
  sql,
  marker,
}) => {
  await openForm(page);
  const l = line(page, 1);
  await l.getByLabel("Label (optional)").fill(`Too long ${marker}`);
  await l
    .getByLabel("Provider")
    .selectOption({ label: "Open-weight (Together)" });
  await l
    .getByLabel("Model", { exact: true })
    .selectOption({ label: "Muse Glimmer 30B" });
  await l.getByLabel("Requests per month").fill("1000");
  await l.getByLabel("Average input tokens per request").fill("150000");
  await l.getByLabel("Average output tokens per request").fill("1000");
  await page.getByRole("button", { name: "Calculate" }).click();

  const input = l.getByLabel("Average input tokens per request");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription(
    /These requests would not fit Muse Glimmer 30B's context window of 131,072 tokens\./,
  );
  // The meter counts the same request against the same window, with its
  // caption, and opens by itself over the limit.
  const meter = page.getByRole("button", { name: /^Context window,/ });
  await expect(meter).toHaveAccessibleName(
    "Context window, 151,000 of 131,072 tokens used, over limit",
  );
  await expect(meter).toHaveAttribute("aria-expanded", "true");
  await expect(
    l.getByText(
      "How much of Muse Glimmer 30B's context window one request uses.",
    ),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  expect(await reportsWith(sql, marker)).toBe(0);
});

test("an ordinary line shows no context meter: it appears only from a quarter of the limit that binds the request", async ({
  page,
  marker,
}) => {
  // The meter's button is named "{limit}, N of M tokens used".
  const meter = page.getByRole("button", { name: / tokens used/ });
  await openForm(page);
  // GPT-6.3 Astra with the default 1,500 + 400 tokens: well under a quarter.
  await fillLine(page, 1, `Ordinary ${marker}`);
  const l = line(page, 1);
  await expect(meter).toHaveCount(0);
  await expect(l.getByText(/one request uses\.$/)).toHaveCount(0);
  // Past a quarter it appears, closed (the owner's setting), against the
  // limit that binds: 400,000 input tokens are 43% of the 922,000-token input
  // cap and 38% of the 1,050,000-token window, so the cap.
  await l.getByLabel("Average input tokens per request").fill("400000");
  await expect(meter).toHaveAccessibleName(
    "Maximum input, 400,000 of 922,000 tokens used",
  );
  await expect(meter).toHaveAttribute("aria-expanded", "false");
  await expect(
    l.getByText("How much of GPT-6.3 Astra's maximum input one request uses."),
  ).toBeVisible();
});

test("pressing the demo's sentence opens the description box with that sentence selected, and never replaces typed text", async ({
  page,
}) => {
  await openForm(page);
  const demo = page.getByRole("region", { name: "Sample workloads" });
  const sentence = demo.getByRole("button", {
    name: "Click to write your own",
  });
  const box = page.getByRole("textbox", { name: "Describe your workload" });
  await expect(box).toBeHidden();
  await sentence.click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(/^We run a .+ requests a month, .+\.$/);
  // Selected: typing replaces the sample.
  await page.keyboard.type("Mine");
  await expect(box).toHaveValue("Mine");
  await sentence.click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("Mine");
});
