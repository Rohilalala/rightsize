import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import {
  createReport,
  expect,
  fillLine,
  line,
  meta,
  openForm,
  REPORT_URL,
  test,
} from "./fixtures";

const GRADE = "Grade my LLM bill";
// A line as /api/intake answers, with a new id each time and nothing assumed.
const helped = (label: string) => ({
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
// Says everything, so no question follows.
const FULL =
  "Support bot on GPT-6.3 Astra, 40,000 requests a month, 1,500 tokens in and 400 tokens out, the same system prompt every time, good enough quality, replies in real time.";
const promptBox = (page: Page) =>
  page.getByRole("textbox", {
    name: "Describe your workload in your own words",
  });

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

// The helper never answers, so the visitor leaves while it is reading.
for (const [name, description] of [
  ["the prompt box", FULL],
  ["the follow-up chat", "A support bot."],
] as const)
  test(`leaving while ${name} is reading and coming back leaves the text editable`, async ({
    page,
    marker,
  }) => {
    await page.route("**/api/intake", () => {});
    await openForm(page);
    await promptBox(page).fill(description);
    await page.getByRole("button", { name: GRADE }).click();
    if (description !== FULL)
      await page.getByRole("button", { name: "Send it as it is" }).click();
    await expect(page.getByText(/Reading/).first()).toBeVisible();

    await fillLine(page, 1, `Away ${marker}`);
    await page.getByRole("button", { name: "Calculate" }).click();
    await expect(page).toHaveURL(REPORT_URL, { timeout: 15_000 });
    await page.goBack();

    await expect(promptBox(page)).toBeEditable();
    await expect(promptBox(page)).toHaveValue(description);
    await expect(page.getByRole("button", { name: GRADE })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Reading…" })).toHaveCount(0);
  });

test("sending the same description twice does not add the lines again", async ({
  page,
}) => {
  await page.route("**/api/intake", (route) =>
    route.fulfill({
      json: {
        ok: true,
        lines: [helped("Bot"), helped("Tagger")],
      },
    }),
  );
  await openForm(page);
  for (const _ of [1, 2]) {
    await promptBox(page).fill(FULL);
    await page.getByRole("button", { name: GRADE }).click();
    await expect(
      page.getByText("Found 2 lines.", { exact: true }),
    ).toBeFocused();
  }
  await expect(page.getByRole("region", { name: /^Line \d$/ })).toHaveCount(2);
});

test("a description replaces a half-filled line, says so, and can be calculated", async ({
  page,
  marker,
}) => {
  await page.route("**/api/intake", (route) =>
    route.fulfill({ json: { ok: true, lines: [helped(`Bot ${marker}`)] } }),
  );
  await openForm(page);
  const input = line(page, 1).getByLabel("Average input tokens per request");
  await input.fill("200000");
  await input.blur();
  await promptBox(page).fill(FULL);
  await page.getByRole("button", { name: GRADE }).click();
  await expect(
    page.getByText("Found 1 line. Replaced 1 unfinished line.", {
      exact: true,
    }),
  ).toBeFocused();
  await expect(page.getByRole("region", { name: /^Line \d$/ })).toHaveCount(1);
  await expect(line(page, 1).getByLabel("Label (optional)")).toHaveValue(
    `Bot ${marker}`,
  );
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(REPORT_URL, { timeout: 15_000 });
});

test("sending the same description after a reload does not add the line again", async ({
  page,
}) => {
  await page.route("**/api/intake", (route) =>
    route.fulfill({ json: { ok: true, lines: [helped("Bot")] } }),
  );
  for (const _ of [1, 2]) {
    // The second visit is a reload.
    await openForm(page);
    await promptBox(page).fill(FULL);
    await page.getByRole("button", { name: GRADE }).click();
    await expect(
      page.getByText("Found 1 line.", { exact: true }),
    ).toBeFocused();
    await expect(page.getByRole("region", { name: /^Line \d$/ })).toHaveCount(
      1,
    );
  }
});

for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`"How each step is priced" lands on the formulas at the first click (motion: ${reducedMotion})`, async ({
    page,
    marker,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await createReport(page, [`Math ${marker}`]);
    await page.getByText("See the math").click();
    await page.getByRole("link", { name: "How each step is priced" }).click();
    await expect(
      page.getByRole("heading", { name: "Cost of a line" }),
    ).toBeInViewport();
  });

test("a 60-character label with no spaces stays inside its card on a phone", async ({
  page,
  marker,
}) => {
  const label = `${marker}${"x".repeat(60 - marker.length)}`;
  await page.setViewportSize({ width: 375, height: 700 });
  await createReport(page, [label]);
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 700 });
    const card = page.getByRole("region", { name: label });
    await card.scrollIntoViewIfNeeded();
    // Nothing in the card is wider than the screen: the heading, the reason
    // and the options table can all be read.
    for (const inside of [
      card,
      card.getByRole("heading", { name: label }),
      card.getByRole("table").first(),
    ]) {
      const box = await inside.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
    }
    expect(
      await card.evaluate((e) =>
        [...e.querySelectorAll("p, h3")]
          .filter((c) => c.getBoundingClientRect().right > innerWidth)
          .map((c) => c.textContent),
      ),
    ).toEqual([]);
  }
});

test("the chat takes a one-word answer, and says what it wants when it cannot read one", async ({
  page,
}) => {
  await openForm(page);
  await promptBox(page).fill("We have a thing.");
  await page.getByRole("button", { name: GRADE }).click();
  const chat = page.getByRole("log", { name: "Follow-up questions" });
  const reply = page.getByRole("textbox", { name: "Type your answer" });
  const send = async (text: string) => {
    await reply.fill(text);
    await reply.press("Enter");
  };
  await send("banana");
  await expect(chat.locator("p").last()).toHaveText(
    /^We could not read that as an answer\. Type a model [^?]*pick one\.$/,
  );
  await send("what is the capital of France?");
  await expect(chat.locator("p").last()).toHaveText(
    /We can only talk about your LLM workload here\.$/,
  );
  await send("opus");
  await expect(
    page.getByText('You wrote "opus". Which one is it?'),
  ).toBeVisible();
});

test("a description close to the limit is sent as it is, with no questions", async ({
  page,
}) => {
  const long = `A support bot. ${"We help people with their orders. ".repeat(50)}`;
  expect(long.length).toBeGreaterThan(1600);
  let sent = "";
  await page.route("**/api/intake", (route) => {
    sent = route.request().postDataJSON().description;
    return route.fulfill({ json: { ok: true, lines: [helped("Bot")] } });
  });
  await openForm(page);
  await promptBox(page).fill(long);
  await page.getByRole("button", { name: GRADE }).click();
  await expect(page.getByText("Found 1 line.", { exact: true })).toBeFocused();
  expect(sent.trim()).toBe(long.trim());
});

test("focus waits on the chat's status while it reads, then goes to Try again", async ({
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
  await promptBox(page).fill("A support bot.");
  await page.getByRole("button", { name: GRADE }).click();
  await page.getByRole("button", { name: "Send it as it is" }).click();
  await expect(
    page.getByText("That is everything. Reading it now…"),
  ).toBeFocused();
  answer();
  await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
});

test("the reply field is described by its question, which stays one live region", async ({
  page,
}) => {
  await openForm(page);
  await promptBox(page).fill("A support bot.");
  await page.getByRole("button", { name: GRADE }).click();
  const reply = page.getByRole("textbox", { name: "Type your answer" });
  await expect(reply).toHaveAccessibleDescription(
    "Which model do you run today?",
  );
  const region = await page
    .locator('[aria-live="polite"][tabindex="-1"]')
    .elementHandle();
  await page.getByRole("button", { name: "Skip this one" }).click();
  await expect(reply).toHaveAccessibleDescription(
    "About how many requests a month?",
  );
  expect(await region?.evaluate((e) => e.isConnected && e.textContent)).toBe(
    "About how many requests a month?",
  );
});

for (const height of [680, 450])
  test(`each question and its reply field are on screen at 1280 × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height });
    await openForm(page);
    await promptBox(page).fill("We have a thing.");
    await page.getByRole("button", { name: GRADE }).click();
    const reply = page.getByRole("textbox", { name: "Type your answer" });
    const question = page.locator('[aria-live="polite"][tabindex="-1"]');
    for (const ask of [
      "Which model do you run today?",
      "About how many requests a month?",
      "What does it mostly do?",
      "How long is a typical prompt?",
    ]) {
      await expect(question).toHaveText(ask);
      await expect(reply).toBeInViewport({ ratio: 1 });
      await expect(question).toBeInViewport({ ratio: 1 });
      await page.getByRole("button", { name: "Skip this one" }).click();
    }
  });

test("Calculate with no provider asks for the provider, not the model", async ({
  page,
}) => {
  await openForm(page);
  await page.getByRole("button", { name: "Calculate" }).click();
  const provider = line(page, 1).getByLabel("Provider");
  await expect(provider).toBeFocused();
  await expect(provider).toHaveAccessibleDescription("Choose a provider");
  const model = line(page, 1).getByLabel("Model", { exact: true });
  await expect(model).not.toHaveAttribute("aria-invalid");
  await provider.selectOption({ label: "OpenAI" });
  await expect(model).toHaveAccessibleDescription("Choose a model");
});

test("a workload of no requests or no input makes no report", async ({
  page,
  marker,
}) => {
  await openForm(page);
  await fillLine(page, 1, `Nothing ${marker}`, { requests: "0" });
  const input = line(page, 1).getByLabel("Average input tokens per request");
  await input.fill("0");
  // Leave the field first: its error appears and moves the button down.
  await input.blur();
  await page.getByRole("button", { name: "Calculate" }).click();
  const requests = line(page, 1).getByLabel("Requests per month");
  await expect(requests).toBeFocused();
  await expect(requests).toHaveAccessibleDescription(/Enter at least 1\./);
  await expect(input).toHaveAccessibleDescription(/Enter at least 1\./);
  await expect(page).toHaveURL("/");
});

test("the cost section splits today's bill by lever, and fits 320 px", async ({
  page,
  marker,
}) => {
  await createReport(page, [`Split ${marker}`]);
  await page.setViewportSize({ width: 320, height: 640 });
  const split = page.getByRole("list", { name: "Today's bill, split" });
  await expect(split.getByRole("listitem")).toContainText([
    /Still paid\$[\d,.]+ a month, \d+%/,
    /Model switch/,
    /Routing/,
    /Caching/,
    /Batch/,
  ]);
  // The parts add up to today's bill, to the rounding of each figure.
  const amounts = (await split.getByRole("listitem").allTextContents()).map(
    (t) => Number(t.match(/\$([\d,.]+)/)?.[1]?.replaceAll(",", "")),
  );
  await page.getByText("Chart data as a table").click();
  const today = await page
    .getByRole("row", { name: /^Current/ })
    .getByRole("cell")
    .last()
    .textContent();
  expect(
    Math.abs(
      amounts.reduce((a, b) => a + b, 0) - Number(today?.replace(/[$,]/g, "")),
    ),
  ).toBeLessThan(5);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  // The ribbon's middle label is whole (on two lines here), not cut with dots.
  expect(
    await page
      .getByText("After routing", { exact: true })
      .first()
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("a pointer resting on a summary tile does not dim the other tiles", async ({
  page,
  marker,
}) => {
  await createReport(page, [`Dim ${marker}`]);
  const tile = page.locator('div[data-lever="downgrade"]').first();
  await tile.hover();
  await expect(page.locator('div[data-lever="routing"]').first()).toHaveCSS(
    "opacity",
    "1",
  );
  // In the tables the other levers still step back.
  await page.getByText("Savings by lever").first().click();
  await page.locator('tr[data-lever="downgrade"]').first().hover();
  await expect(page.locator('tr[data-lever="routing"]').first()).toHaveCSS(
    "opacity",
    "0.35",
  );
});

test("a shared link to the home page has a large preview image", async ({
  request,
}) => {
  // As a link-preview bot reads it: the server's HTML.
  const html = await (
    await request.get("/", { headers: { "user-agent": "Twitterbot/1.0" } })
  ).text();
  expect(meta(html, "twitter:card")).toBe("summary_large_image");
  expect(meta(html, "og:image:alt")).toBe(
    "Rightsize: Grade your LLM bill. Then check our math.",
  );
  const image = new URL(meta(html, "og:image") ?? "");
  expect(meta(html, "twitter:image")).toContain(image.pathname);
  const file = await request.get(image.pathname + image.search);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toBe("image/png");
});

test("the live demo stays stopped for a keyboard user when the mouse passes over", async ({
  page,
}) => {
  await openForm(page);
  const demo = page.getByRole("region", {
    name: "Sample workloads, priced by the same engine as your report.",
  });
  const playing = () =>
    demo.evaluate((e) => (e as HTMLElement).style.getPropertyValue("--play"));
  await demo.getByRole("button", { name: "Pause the samples" }).focus();
  await expect.poll(playing).toBe("paused");
  await demo.hover();
  await page.mouse.move(0, 0);
  expect(await playing()).toBe("paused");
});

test("the chat notes an answer starting with a capital", async ({ page }) => {
  await openForm(page);
  await promptBox(page).fill(
    "A support bot on GPT-5.5 and Claude Opus 5, 5,000 requests a month.",
  );
  await page.getByRole("button", { name: GRADE }).click();
  const reply = page.getByRole("textbox", { name: "Type your answer" });
  await reply.fill("evenly");
  await reply.press("Enter");
  await expect(
    page.getByRole("log", { name: "Follow-up questions" }),
  ).toContainText("Noted. Evenly.");
});

test("a report's five-item menu is on one row at 375 px", async ({
  page,
  marker,
}) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await createReport(page, [`Menu ${marker}`]);
  expect(
    await page
      .getByRole("navigation", { name: "Sections" })
      .getByRole("list")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("on a phone a long status leaves the line's heading whole", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openForm(page);
  await line(page, 1).getByLabel("Provider").selectOption({ label: "OpenAI" });
  await line(page, 1)
    .getByLabel("Model", { exact: true })
    .selectOption({ label: "GPT-6 Luna" });
  await expect(line(page, 1)).toContainText("Needs requests per month");
  const heading = line(page, 1).getByRole("heading", { name: "Line 1" });
  // One line of text.
  expect((await heading.boundingBox())?.height).toBeLessThan(30);
});

test("the phone menu is 14 px and fits at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openForm(page);
  const link = page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link")
    .first();
  await expect(link).toHaveCSS("font-size", "14px");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  // And from 375 px the whole menu is on one row, none of it scrolled off.
  await page.setViewportSize({ width: 375, height: 640 });
  expect(
    await page
      .getByRole("navigation", { name: "Sections" })
      .getByRole("list")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(0);
});

// A real press and release where the button was before it: leaving the field
// shows its error and moves everything under it.
// One column (under 640 px): beside another field the error has room already.
// Tall, so the page starts above the field and Chrome's scroll anchoring cannot
// hold the button still for us (Safari has none).
async function clickOnce(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`${target} is not on screen`);
  // Near its top edge: the part a button moving down slides out from under.
  await page.mouse.move(box.x + box.width / 2, box.y + 8);
  await page.mouse.down();
  await page.mouse.up();
}

test("one click on Calculate straight from a field with a wrong value submits", async ({
  page,
  marker,
}) => {
  await page.setViewportSize({ width: 500, height: 2400 });
  await openForm(page);
  await fillLine(page, 1, `Once ${marker}`);
  const requests = line(page, 1).getByLabel("Requests per month");
  await requests.fill("abc");
  await clickOnce(page, page.getByRole("button", { name: "Calculate" }));
  await expect(requests).toHaveAccessibleDescription(/Enter a whole number/);
  await expect(requests).toBeFocused();
});

test("one click on Add another line or Done straight from such a field works too", async ({
  page,
  marker,
}) => {
  await page.setViewportSize({ width: 500, height: 2400 });
  await openForm(page);
  await fillLine(page, 1, `Add ${marker}`);
  await line(page, 1).getByLabel("Requests per month").fill("abc");
  const add = page.getByRole("button", { name: "Add another line" });
  await clickOnce(page, add);
  await expect(line(page, 2)).toBeVisible();
  await expect(add).toBeFocused();

  await line(page, 1).getByLabel("Requests per month").fill("");
  await line(page, 1).getByLabel("Requests per month").blur();
  await line(page, 2).getByLabel("Requests per month").fill("abc");
  const done = page.getByRole("button", { name: "Done with line 2" });
  await clickOnce(page, done);
  await expect(page.getByRole("button", { name: "Edit line 2" })).toBeFocused();
});
