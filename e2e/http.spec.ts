import {
  createReport,
  expect,
  meta,
  REPORT_URL,
  test,
  unknownId,
} from "./fixtures";

// Raw responses, as a crawler or link-preview bot gets them (no JavaScript).
// Header values from src/app/CLAUDE.md and r/[id]/opengraph-image.tsx.
const REPORT_CACHE = "s-maxage=2592000, stale-while-revalidate=28944000"; // cacheLife("max")
const MISSING_CACHE = "s-maxage=60, stale-while-revalidate=240"; // a minute, then stale up to 5
const CARD_CACHE =
  "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";

const MISSING = [
  ["a well-formed but unknown", () => `/r/${unknownId()}`],
  ["a malformed", () => "/r/not-an-id"],
] as const;

for (const [kind, path] of MISSING) {
  test(`${kind} report ID answers 404 with noindex, and the not-found page links home`, async ({
    request,
    page,
  }) => {
    const url = path();
    const res = await request.get(url);
    expect(res.status()).toBe(404);
    expect(meta(await res.text(), "robots")).toContain("noindex");

    expect((await page.goto(url))?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "Grade your own LLM bill" }),
    ).toHaveAttribute("href", "/");
  });
}

// An unmatched URL is the control: the same not-found page, in its HTML.
for (const [kind, path, isReport] of [
  ...MISSING.map(([k, p]) => [`${k} report ID`, p, true] as const),
  ["an unmatched URL", () => `/no-such-page-${unknownId()}`, false] as const,
]) {
  test(`without JavaScript, ${kind} shows the not-found page and its link home`, async ({
    rawPage,
  }) => {
    test.fail(
      isReport,
      "Defect: a missing report's 404 is sent with an empty <body>; the not-found page is only in the RSC payload, so without JavaScript the page is blank.",
    );
    expect((await rawPage.goto(path()))?.status()).toBe(404);
    await expect(rawPage.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      rawPage.getByRole("link", { name: "Grade your own LLM bill" }),
    ).toHaveAttribute("href", "/");
  });
}

test("an existing report answers 200 with its preview tags, canonical URL, noindex and content in the raw HTML", async ({
  page,
  request,
  rawPage,
  marker,
  baseURL,
}) => {
  const label = `Crawler view ${marker}`;
  const id = await createReport(page, [label]);
  const url = `${baseURL}/r/${id}`;

  const res = await request.get(`/r/${id}`);
  expect(res.status()).toBe(200);
  const head = (await res.text()).match(/<head>[\s\S]*<\/head>/)?.[0] ?? "";
  expect(meta(head, "og:title")).toMatch(/^Grade [ABCDF]: /);
  expect(meta(head, "og:description")).toBeTruthy();
  expect(meta(head, "og:image")).toContain(`/r/${id}/opengraph-image/card`);
  expect(meta(head, "twitter:card")).toBe("summary_large_image");
  expect(meta(head, "twitter:image")).toBe(meta(head, "og:image"));
  expect(head).toContain(`<link rel="canonical" href="${url}"/>`);
  expect(meta(head, "robots")).toContain("noindex");

  // The report itself is in the server's HTML.
  await rawPage.goto(`/r/${id}`);
  await expect(rawPage.getByRole("heading", { name: label })).toBeVisible();
  const figures = rawPage
    .getByRole("region", { name: "LLM spend grade" })
    .getByRole("definition");
  await expect(figures).toHaveCount(3);
  await expect(figures.first()).toHaveText(/^\$[\d,]+/);
});

test("the preview image answers 200 PNG with the success cache header, and 404 for an unknown or malformed ID", async ({
  page,
  request,
  marker,
}) => {
  const id = await createReport(page, [`Preview card ${marker}`]);
  const html = await (await request.get(`/r/${id}`)).text();
  const image = meta(html, "og:image") ?? "";

  const res = await request.get(image);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
  expect(res.headers()["cache-control"]).toBe(CARD_CACHE);
  expect((await res.body()).subarray(1, 4).toString()).toBe("PNG");

  for (const other of [unknownId(), "not-an-id"]) {
    const missing = await request.get(`/r/${other}/opengraph-image/card`);
    expect(missing.status(), other).toBe(404);
  }
});

test("a report is cached for 30 days and served again without the database; a missing ID for a minute", async ({
  page,
  request,
  sql,
  marker,
}) => {
  const label = `Cached ${marker}`;
  const id = await createReport(page, [label]);
  expect(page.url()).toMatch(REPORT_URL);

  const first = await request.get(`/r/${id}`);
  expect(first.status()).toBe(200);
  expect(first.headers()["cache-control"]).toBe(REPORT_CACHE);

  // With the row gone, only the page cache can still answer.
  await sql`delete from reports where id = ${id}`;
  const second = await request.get(`/r/${id}`);
  expect(second.status()).toBe(200);
  expect(second.headers()["x-nextjs-cache"]).toBe("HIT");
  expect(await second.text()).toContain(label);

  const missing = await request.get(`/r/${unknownId()}`);
  expect(missing.status()).toBe(404);
  expect(missing.headers()["cache-control"]).toBe(MISSING_CACHE);
});
