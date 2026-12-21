import type { Locator, Page } from "@playwright/test";
import {
  countActions,
  createReport,
  EFFICIENT,
  EFFICIENT_WITH_METERLINE,
  expect,
  leadForm,
  leadsWith,
  tabTo,
  test,
} from "./fixtures";

// No Upstash and no email provider here: the report email is never sent, so
// these tests check what the visitor sees and what `leads` holds.

const SAVED =
  "Saved. We are emailing you the link now. If it does not arrive, this page's address is your report, so keep it.";
const CALL = "I would like a call with Meterline about committed capacity";

const field = (form: Locator, name: string) =>
  form.getByRole("textbox", { name, exact: true });

// True when every element comes after the one before it in the document.
async function inOrder(page: Page, parts: Locator[]): Promise<boolean> {
  const els = await Promise.all(parts.map((p) => p.elementHandle()));
  return page.evaluate(
    (list) =>
      list.every(
        (el, i) =>
          i === 0 ||
          (el !== null &&
            list[i - 1] !== null &&
            !!(
              (list[i - 1] as Node).compareDocumentPosition(el) &
              Node.DOCUMENT_POSITION_FOLLOWING
            )),
      ),
    els,
  );
}

// A link in the report reaches its own form: the fragment names the form's
// section, the page scrolls to it, and Tab goes on from there.
async function reachesForm(page: Page, link: Locator, id: string) {
  const form = leadForm(page);
  await expect(link).toHaveAttribute("href", `#report-${id}-save`);
  await expect(form).toHaveAttribute("id", `report-${id}-save`);
  await link.click();
  expect(new URL(page.url()).hash).toBe(`#report-${id}-save`);
  await expect(form).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(field(form, "Email")).toBeFocused();
}

test("a savings report shows the report, the lead form, the share bar, the invitation and the link home in that order; the form is in raw HTML that is the same for every visitor", async ({
  page,
  request,
  rawPage,
  marker,
}) => {
  const id = await createReport(page, [`Order ${marker}`]);
  const main = page.getByRole("main");
  expect(
    await inOrder(page, [
      main.getByText(/^Prices as of /), // the report's last line
      leadForm(page),
      main.getByRole("region", { name: "Share this report" }),
      main.getByText(
        "Describe your workload and get a graded report like this one.",
        { exact: true },
      ),
      main.getByRole("link", { name: "Grade your own LLM bill" }),
    ]),
  ).toBe(true);

  // Without JavaScript the form is there, ready to submit.
  await rawPage.goto(`/r/${id}`);
  const raw = rawPage.getByRole("region", { name: "Email me this report" });
  await expect(field(raw, "Email")).toBeVisible();
  await expect(
    raw.getByRole("button", { name: "Send me the report" }),
  ).toBeVisible();

  // Two browsers with their own cookies get the same bytes.
  const as = (userAgent: string, cookie: string, language: string) =>
    request
      .get(`/r/${id}`, {
        headers: {
          "user-agent": userAgent,
          cookie,
          "accept-language": language,
        },
      })
      .then((r) => r.text());
  const one = await as(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    "session=abc; theme=light",
    "en-GB",
  );
  const two = await as(
    "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
    "session=xyz; seen=1",
    "de-DE",
  );
  const at = [...one].findIndex((c, i) => c !== two[i]);
  expect(
    one === two,
    `first difference at ${at}: …${one.slice(at - 60, at + 60)}… vs …${two.slice(at - 60, at + 60)}…`,
  ).toBe(true);
});

test("an efficient report offers the price-drop form, says its emails are not automated, and its link takes the reader to that form", async ({
  page,
  marker,
}) => {
  const id = await createReport(page, [`Efficient ${marker}`], EFFICIENT);
  const form = page.getByRole("region", {
    name: "Tell me when prices drop for my stack",
  });
  await expect(
    form.getByText(
      "Ask to be told when a price change would move this report. We keep your request with your email; price-change emails are not automated yet.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(form.getByRole("checkbox", { name: CALL })).toHaveCount(0);

  const block = page.getByRole("region", { name: "Already efficient" });
  await expect(block).toContainText("those emails are not automated yet");
  await reachesForm(
    page,
    block.getByRole("link", { name: "Tell me when prices drop for my stack" }),
    id,
  );
});

test("with Meterline prominent the form offers the call, and 'Book a call with Meterline' takes the reader to it", async ({
  page,
  marker,
}) => {
  const id = await createReport(page, [`Meterline ${marker}`]);
  await expect(
    leadForm(page).getByRole("checkbox", { name: CALL }),
  ).toBeVisible();
  await reachesForm(
    page,
    page
      .getByRole("region", { name: "Capture this with Meterline" })
      .getByRole("link", { name: "Book a call with Meterline" }),
    id,
  );
});

test("an efficient report with Meterline prominent offers the price-drop form with the call box and says how to ask for the call", async ({
  page,
  marker,
}) => {
  const id = await createReport(
    page,
    [`Efficient big ${marker}`],
    EFFICIENT_WITH_METERLINE,
  );
  const form = page.getByRole("region", {
    name: "Tell me when prices drop for my stack",
  });
  await expect(
    form.getByText("To ask for a call with Meterline, tick the box below.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(form.getByRole("checkbox", { name: CALL })).toBeVisible();
  await reachesForm(
    page,
    page
      .getByRole("region", { name: "The lever left is committed capacity" })
      .getByRole("link", { name: "Book a call with Meterline" }),
    id,
  );
});

test("an email the browser can tell is wrong shows the error under the field, marks it and focuses it, and sends nothing", async ({
  page,
  marker,
}) => {
  const id = await createReport(page, [`Bad email ${marker}`]);
  const actions = countActions(page);
  const form = leadForm(page);
  const email = field(form, "Email");
  await email.fill("nope");
  await form.getByRole("button", { name: "Send me the report" }).click();

  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  const describedBy = (await email.getAttribute("aria-describedby")) ?? "";
  expect(describedBy).toMatch(new RegExp(`^report-${id}-`));
  const error = page.locator(`[id="${describedBy}"]`);
  await expect(error).toHaveText("Enter a valid email address");
  await expect(error).toBeVisible();
  const [fieldBox, errorBox] = await Promise.all([
    email.boundingBox(),
    error.boundingBox(),
  ]);
  expect(errorBox?.y ?? 0).toBeGreaterThan(fieldBox?.y ?? 0);
  expect(actions.sent).toBe(0);
});

test("an email only the server refuses shows the check-the-fields alert, focused, keeps what was typed and stores nothing", async ({
  page,
  sql,
  marker,
}) => {
  await createReport(page, [`Server refuses ${marker}`]);
  const actions = countActions(page);
  const form = leadForm(page);
  await field(form, "Email").fill("ana@example.");
  await field(form, "Company (optional)").fill(`Acme ${marker}`);
  await field(form, "Role (optional)").fill("CTO");
  await form
    .getByRole("combobox", { name: "Monthly LLM spend" })
    .selectOption({ label: "$1,000 to $10,000" });
  await form.getByRole("button", { name: "Send me the report" }).click();

  const alert = form.getByRole("alert");
  await expect(alert).toHaveText("Check the fields and try again.");
  await expect(alert).toBeFocused();
  await expect(field(form, "Email")).toHaveValue("ana@example.");
  await expect(field(form, "Company (optional)")).toHaveValue(`Acme ${marker}`);
  await expect(field(form, "Role (optional)")).toHaveValue("CTO");
  await expect(
    form.getByRole("combobox", { name: "Monthly LLM spend" }),
  ).toHaveValue("1k-10k");
  await expect.poll(() => actions.done).toBe(actions.sent);
  expect(actions.sent).toBe(1);
  expect((await leadsWith(sql, marker)).n).toBe(0);
});

test("a valid email is saved once with the one success message focused; a double click sends one request and the same email again stores nothing new", async ({
  page,
  sql,
  marker,
}) => {
  await createReport(page, [`Saved ${marker}`]);
  const actions = countActions(page);
  const submit = async (twice: boolean) => {
    const form = leadForm(page);
    await field(form, "Email").fill(`${marker}@example.com`);
    const button = form.getByRole("button", { name: "Send me the report" });
    await (twice ? button.dblclick() : button.click());
    const status = form.getByRole("status");
    await expect(status).toHaveText(SAVED);
    await expect(status).toBeFocused();
    await expect.poll(() => actions.done).toBe(actions.sent);
  };

  await submit(true);
  expect(actions.sent).toBe(1);
  expect(await leadsWith(sql, marker)).toEqual({ n: 1, unsent: 1 });

  await page.reload();
  await submit(false);
  expect(actions.sent).toBe(2);
  expect(await leadsWith(sql, marker)).toEqual({ n: 1, unsent: 1 });
});

test("the honeypot is out of the keyboard's and the accessibility tree's reach, and a filled one gets the success message with nothing stored", async ({
  page,
  sql,
  marker,
}) => {
  await createReport(page, [`Honeypot ${marker}`]);
  const actions = countActions(page);
  const form = leadForm(page);
  const honeypot = form.locator('input[name="rs_extra"]');
  await expect(honeypot).toHaveCount(1);
  expect(await form.ariaSnapshot()).not.toContain("Leave this field empty");

  // Tab from the email field to the submit button never lands on it.
  await field(form, "Email").focus();
  const submit = form.getByRole("button", { name: "Send me the report" });
  for (let i = 0; i < 10; i++) {
    if (await submit.evaluate((e) => e === document.activeElement)) break;
    await page.keyboard.press("Tab");
    await expect(honeypot).not.toBeFocused();
  }
  await expect(submit).toBeFocused();

  await honeypot.evaluate((e) => {
    (e as HTMLInputElement).value = "https://spam.example";
  });
  await field(form, "Email").fill(`${marker}@example.com`);
  await submit.click();
  await expect(form.getByRole("status")).toHaveText(SAVED);
  await expect.poll(() => actions.done).toBe(actions.sent);
  expect(actions.sent).toBe(1);
  expect((await leadsWith(sql, marker)).n).toBe(0);
});

test("without JavaScript the form posts to the page, which answers 200 without a query string or the typed email, and nothing is stored", async ({
  page,
  rawPage,
  sql,
  marker,
}) => {
  const id = await createReport(page, [`No script ${marker}`]);
  const email = `${marker}@example.com`;
  await rawPage.goto(`/r/${id}`);
  const form = rawPage.getByRole("region", { name: "Email me this report" });
  await field(form, "Email").fill(email);
  await field(form, "Company (optional)").fill(`Acme ${marker}`);
  const sent = rawPage.waitForResponse((r) =>
    r.request().isNavigationRequest(),
  );
  await form.getByRole("button", { name: "Send me the report" }).click();
  const res = await sent;

  expect(res.request().method()).toBe("POST");
  expect(res.status()).toBe(200);
  expect(new URL(res.url()).search).toBe("");
  await rawPage.waitForLoadState();
  expect(new URL(rawPage.url()).search).toBe("");
  expect(await res.text()).not.toContain(email);
  expect((await leadsWith(sql, marker)).n).toBe(0);
});

test("after a valid submit the email is in no URL, not in browser storage, and not in the report's HTML on reload", async ({
  page,
  request,
  sql,
  marker,
}) => {
  const id = await createReport(page, [`Private ${marker}`]);
  const email = `${marker}@example.com`;
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  const form = leadForm(page);
  await field(form, "Email").fill(email);
  await form.getByRole("button", { name: "Send me the report" }).click();
  await expect(form.getByRole("status")).toHaveText(SAVED);
  expect((await leadsWith(sql, marker)).n).toBe(1);

  const leaks = (text: string) =>
    text.includes(email) || text.includes(encodeURIComponent(email));
  expect(urls.filter(leaks)).toEqual([]);
  expect(leaks(page.url())).toBe(false);
  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(leaks(stored)).toBe(false);

  await page.reload();
  expect(leaks(await page.content())).toBe(false);
  expect(leaks(await (await request.get(`/r/${id}`)).text())).toBe(false);
});

test("no script the report page loads contains zod", async ({
  page,
  request,
  marker,
}) => {
  const id = await createReport(page, [`Bundle ${marker}`]);
  await page.goto(`/r/${id}`, { waitUntil: "load" });
  const scripts = await page.evaluate(() => [
    ...new Set([
      ...[...document.scripts].map((s) => s.src).filter(Boolean),
      ...performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((name) => /\.js(\?|$)/.test(name)),
    ]),
  ]);
  expect(scripts.length).toBeGreaterThan(0);
  const withZod: string[] = [];
  for (const src of scripts)
    if (/ZodError|_zod/.test(await (await request.get(src)).text()))
      withZod.push(src);
  expect(withZod).toEqual([]);
});

test("from the top of a report, Tab reaches email, company, role, spend, the call box and submit in that order, then the share bar", async ({
  page,
  marker,
}) => {
  const id = await createReport(page, [`Tab order ${marker}`]);
  await page.goto(`/r/${id}`);
  const form = leadForm(page);
  const share = page.getByRole("region", { name: "Share this report" });
  const order = [
    field(form, "Email"),
    field(form, "Company (optional)"),
    field(form, "Role (optional)"),
    form.getByRole("combobox", { name: "Monthly LLM spend" }),
    form.getByRole("checkbox", { name: CALL }),
    form.getByRole("button", { name: "Send me the report" }),
    share.getByRole("textbox", { name: "Report link" }),
    share.getByRole("button", { name: "Copy link" }),
    share.getByRole("link", { name: /^Post on X/ }),
    share.getByRole("link", { name: /^Share on LinkedIn/ }),
    page.getByRole("link", { name: "Grade your own LLM bill" }),
  ];
  await tabTo(page, order[0] as Locator);
  for (const next of order.slice(1)) {
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
  }
});
