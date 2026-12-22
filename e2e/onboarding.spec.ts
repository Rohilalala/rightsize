import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import {
  expect,
  fillLine,
  line,
  openForm,
  REPORT_URL,
  reportsWith,
  test,
} from "./fixtures";

const GRADE = "Grade my LLM bill";
const promptBox = (page: Page) =>
  page.getByRole("textbox", {
    name: "Describe your workload in your own words",
  });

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
  await promptBox(page).fill("A support bot and a nightly tagger.");
  await page.getByRole("button", { name: GRADE }).click();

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

test("the prompt box says it is reading, then why it could not, and keeps the text", async ({
  page,
}) => {
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  let sent = 0;
  await page.route("**/api/intake", async (route) => {
    sent++;
    await answered;
    await route.fulfill({ json: { ok: false, reason: "disabled" } });
  });
  await openForm(page);
  // Empty: it says so, takes focus, and sends nothing.
  await page.getByRole("button", { name: GRADE }).click();
  await expect(promptBox(page)).toBeFocused();
  await expect(
    page.getByText("Type a description first, or fill the form below."),
  ).toBeVisible();
  expect(sent).toBe(0);

  // Enter sends; pressing again while it reads sends nothing more.
  await page.keyboard.type("A support bot.");
  await page.keyboard.press("Enter");
  const reading = page.getByRole("button", { name: "Reading…" });
  await expect(reading).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");

  answer();
  await expect(
    page.getByRole("status").filter({ hasText: "AI helper" }),
  ).toHaveText(
    "The AI helper is switched off right now. The form below works without it.",
  );
  await expect(promptBox(page)).toHaveValue("A support bot.");
  expect(sent).toBe(1);
  // Kept for a reload, too.
  await page.reload();
  await expect(promptBox(page)).toHaveValue("A support bot.");
});

test("after the helper fills the form, focus moves to its message above the lines", async ({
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
  await promptBox(page).fill("A support bot.");
  await page.getByRole("button", { name: GRADE }).click();
  await expect(page.getByText(/^Found 1 line\./)).toBeFocused();
  await expect(line(page, 1).getByLabel("Label (optional)")).toHaveValue("Bot");
});

test("while the visitor types, the checklist shows what is covered and what is missing, without any request", async ({
  page,
}) => {
  await openForm(page);
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") sent.push(r.url());
  });
  const list = page.getByRole("list", { name: "What your description covers" });
  const missing = (name: string) => list.getByRole("button", { name });
  await expect(missing("Model")).toBeVisible();
  await expect(missing("Requests")).toBeVisible();

  await promptBox(page).click();
  await page.keyboard.type("A support bot on Claude, about 40k chats a month.");
  await expect(list).toContainText("40k a month");
  await expect(list).toContainText("Anthropic");
  await expect(missing("Requests")).toHaveCount(0);
  // A family without a version is not a model yet.
  await expect(missing("Model which version?")).toBeVisible();
  await expect(page.getByText("Still needed: model")).toBeVisible();

  // Pressing a missing part adds a sentence with its gap selected.
  await missing("Model").click();
  await expect(promptBox(page)).toBeFocused();
  await page.keyboard.type("Claude Sonnet 5.5");
  await expect(promptBox(page)).toHaveValue(
    "A support bot on Claude, about 40k chats a month. The model is Claude Sonnet 5.5.",
  );
  await expect(missing("Model")).toHaveCount(0);
  await expect(page.getByText(/^Enough to grade\./)).toBeVisible();
  expect(sent).toEqual([]);
});

test("an example fills the empty box, and the examples step aside for the visitor's own words", async ({
  page,
}) => {
  await openForm(page);
  const example = page.getByRole("button", {
    name: "Support bot",
    exact: true,
  });
  await example.click();
  await expect(promptBox(page)).toHaveValue(/^We run a support bot on /);
  await expect(promptBox(page)).toBeFocused();
  await page.keyboard.type(" Mine.");
  await expect(example).toBeHidden();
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
