import {
  blockOutside,
  createReport,
  expect,
  meta,
  REPORT_URL,
  test,
  unknownId,
} from "./fixtures";

// Raw responses (no JavaScript; the request fixture follows no redirect).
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
    rawPage,
  }) => {
    const url = path();
    const res = await request.get(url);
    expect(res.status()).toBe(404);
    expect(meta(await res.text(), "robots")).toContain("noindex");
    // The same page without JavaScript: rawPage's teardown reports any
    // outside request here, outside the expected failure below.
    expect((await rawPage.goto(url))?.status()).toBe(404);

    expect((await page.goto(url))?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "Grade your own LLM bill" }),
    ).toHaveAttribute("href", "/");
  });
}

// An unmatched URL is the control: the same not-found page, in its HTML.
// Status and noindex for report IDs are checked above; this is only the body.
for (const [kind, path, isReport] of [
  ...MISSING.map(([k, p]) => [`${k} report ID`, p, true] as const),
  ["an unmatched URL", () => `/no-such-page-${unknownId()}`, false] as const,
]) {
  test(`without JavaScript, ${kind} shows the not-found page's link home`, async ({
    browser,
    baseURL,
  }) => {
    test.fail(
      isReport,
      "Framework limit of this blocking route (low severity): notFound() thrown outside Suspense escapes the HTML shell, so Next sends its error shell with an empty <body> and draws the not-found page only in the browser.",
    );
    // Not rawPage: its teardown check would sit inside the expected failure.
    // Outside requests are still blocked here; for report IDs the 404 test
    // above loads the same page through rawPage and reports any.
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    try {
      const seen = await blockOutside(context);
      const page = await context.newPage();
      await page.goto(path());
      if (!isReport) expect(seen).toEqual([]);
      await expect(
        page.getByRole("link", { name: "Grade your own LLM bill" }),
      ).toHaveAttribute("href", "/");
    } finally {
      await context.close();
    }
  });
}

// People get the cached page. HTML-limited bots (link previews) get a fresh
// render on every request instead: Next forces a dynamic render for them
// (`shouldForceDynamicPPRRender` in next/dist/build/templates/app-page-runtime.js).
const AGENTS = [
  [
    "a browser",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
  ],
  ["Twitterbot", "Twitterbot/1.0"],
  ["LinkedInBot", "LinkedInBot/1.0"],
  ["Slackbot", "Slackbot-LinkExpanding 1.0"],
  ["facebookexternalhit", "facebookexternalhit/1.1"],
] as const;

// The value shown under a headline term in raw HTML.
// The value is the first text in its <dd>, inside the rolling number.
const figure = (html: string, term: string) =>
  html.match(
    new RegExp(`<dt[^>]*>${term}</dt><dd[^>]*>(?:<[^>]*>)*([^<]*)<`),
  )?.[1];

for (const [who, userAgent] of AGENTS) {
  const headers = { "user-agent": userAgent };

  test(`for ${who}, an existing report answers 200 with its preview tags, canonical URL, noindex, figures and label in the raw HTML`, async ({
    page,
    request,
    marker,
    baseURL,
  }) => {
    const label = `Crawler view ${marker}`;
    const id = await createReport(page, [label]);

    const res = await request.get(`/r/${id}`, { headers });
    expect(res.status()).toBe(200);
    const html = await res.text();
    const head = html.match(/<head>[\s\S]*<\/head>/)?.[0] ?? "";
    expect(meta(head, "og:title")).toMatch(/^Grade [ABCDF]: /);
    expect(meta(head, "og:description")).toBeTruthy();
    const image = meta(head, "og:image") ?? "";
    expect(new URL(image).origin).toBe(baseURL);
    expect(new URL(image).pathname).toBe(`/r/${id}/opengraph-image/card`);
    expect(meta(head, "twitter:card")).toBe("summary_large_image");
    expect(meta(head, "twitter:image")).toBe(image);
    expect(head).toContain(`<link rel="canonical" href="${baseURL}/r/${id}"/>`);
    expect(meta(head, "robots")).toContain("noindex");

    for (const term of [
      "Annual savings",
      "Current monthly spend",
      "Optimised monthly spend",
    ])
      expect(figure(html, term), term).toMatch(/^\$[\d,]+(\.\d\d)?$/);
    expect(html).toContain(`>${label}</h3>`);
  });

  test(`for ${who}, an unknown report ID answers 404 with noindex`, async ({
    request,
  }) => {
    const res = await request.get(`/r/${unknownId()}`, { headers });
    expect(res.status()).toBe(404);
    expect(meta(await res.text(), "robots")).toContain("noindex");
  });
}

test("the preview image answers 200 PNG with the success cache header, and 404 for an unknown or malformed ID", async ({
  page,
  request,
  marker,
  baseURL,
}) => {
  const id = await createReport(page, [`Preview card ${marker}`]);
  const html = await (await request.get(`/r/${id}`)).text();
  const image = meta(html, "og:image") ?? "";
  expect(new URL(image).origin).toBe(baseURL);

  const res = await request.get(image);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
  expect(res.headers()["cache-control"]).toBe(CARD_CACHE);
  expect((await res.body()).subarray(1, 4).toString()).toBe("PNG");

  // Next's image endpoint would make and keep a new file for every width.
  const source = encodeURIComponent(new URL(image).pathname);
  const resized = await request.get(`/_next/image?url=${source}&w=640&q=75`);
  expect(resized.status()).toBe(404);

  for (const other of [unknownId(), "not-an-id"]) {
    const missing = await request.get(`/r/${other}/opengraph-image/card`);
    expect(missing.status(), other).toBe(404);
  }
});

const SECURITY = {
  "content-security-policy":
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

test("the home page, a report, the preview image and the intake endpoint carry the security headers", async ({
  page,
  request,
  marker,
}) => {
  const id = await createReport(page, [`Headers ${marker}`]);
  const card = await request.get(`/r/${id}/opengraph-image/card`);
  expect(card.headers()["cache-control"]).toBe(CARD_CACHE);
  for (const res of [
    await request.get("/"),
    await request.get(`/r/${id}`),
    card,
    await request.post("/api/intake", { data: { description: "a bot" } }),
  ]) {
    expect(res.headers(), res.url()).toMatchObject(SECURITY);
    expect(res.headers()["x-powered-by"], res.url()).toBeUndefined();
  }
});

// Next keeps the first request's query string in the page it caches.
test("a first visitor's query string is not served to the next reader", async ({
  page,
  request,
  sql,
  marker,
}) => {
  const id = await createReport(page, [`Query ${marker}`]);
  // The form's own navigation already rendered and cached the report, so use
  // a second copy of the row that no request has seen.
  const fresh = unknownId();
  await sql`insert into reports select (jsonb_populate_record(r, ${sql.json({ id: fresh })})).* from reports r where id = ${id}`;
  const first = await request.get(`/r/${fresh}?mc_eid=FIRSTVISITOR`);
  expect(first.status()).toBe(307);
  expect(first.headers().location).toBe(`/r/${fresh}`);
  const second = await request.get(`/r/${fresh}`);
  expect(second.status()).toBe(200);
  expect(await second.text()).not.toContain("FIRSTVISITOR");

  await page.goto(`/r/${id}?utm_source=mail`);
  await expect(page).toHaveURL(`/r/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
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
