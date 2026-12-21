# e2e

## Purpose
Playwright suite against a production build (`next build` + `next start`) and a real Postgres: the main path, status codes and caching, link-preview bots, the report's lead form, sharing, page structure, phone layout and a keyboard pass. It is not part of `npm test` (Vitest includes only `src/` and `scripts/`) and not in CI, which has no database.

## Run / test
- Local Postgres, once: `docker run -d --name rightsize-e2e-pg -e POSTGRES_PASSWORD=e2e -p 5544:5432 postgres:17`
- `export DATABASE_URL=postgres://postgres:e2e@localhost:5544/postgres && npm run db:migrate`
- `npm run test:e2e` — builds, starts :3491 (real database) and :3492 (same build, database on a closed port), runs every spec in Chromium at 1280 × 800 and `layout.spec.ts` at 375 × 667. About 20 s with the build.
- One file: `npm run test:e2e -- e2e/http.spec.ts`; one test: `npm run test:e2e -- -g "Enter pressed twice"`; one project: `npm run test:e2e -- --project=phone`
- Browser: `@playwright/test` is pinned to 1.65.2 (Chromium revision 1255); `npx playwright install chromium` if it is missing.

## Debug
- Stops at once with `DATABASE_URL is not set…`: the suite reads `DATABASE_URL` from the shell only, never from `.env.local`, so it cannot write test rows into whatever database `.env.local` points at. `DATABASE_URL must name one or more hosts on this machine…`: the URL has no host of its own (postgres.js would fall back to `PGHOST`), a `host` or `hostaddr` parameter, a socket path, or a host the driver resolves (`postgres(url).options.host`, comma lists included) that is not `localhost`, `127.0.0.1` or `::1`.
- `next start` says there is no production build: the suite's teardown deletes `.next/BUILD_ID` on purpose (see Landmines); run `npm run build`.
- `next build` needs the network: `src/app/layout.tsx` loads Geist and Geist Mono through `next/font/google`, which the build downloads from fonts.googleapis.com (offline, the build fails). The browser then gets the fonts from `/_next/static/media`, never from Google.
- `http://localhost:3491 is already used`: a server you left running (or another worktree) holds 3491 or 3492. The suite never reuses a running server: it could be an older build.
- A failed test leaves `test-results/<test>/`: `error-context.md` (the page's accessibility snapshot) and `trace.zip` (`npx playwright show-trace <path>`).
- Server logs print as `[WebServer]` lines. From :3492, `Report store read failed`, `Report store save failed` and `createReport failed` are expected; so is `Rate limiting is not configured` from both.
- `relation "reports" does not exist`: run `npm run db:migrate` with the same `DATABASE_URL`.
- `Process from config.webServer was not able to start`: usually `next build` failed. It type-checks every `**/*.ts` file, `e2e/` included, so a type error in a spec stops the build; run `npm run typecheck`.

## Landmines
- The database may be shared: every report a test makes carries the `marker` fixture's token in a line label, and every lead it makes carries it in the email (`{marker}@example.com`) or company. Counts (`reportsWith`, `leadsWith`) and the fixture's clean-up match only that token, leads first (they reference reports). Never count or delete all rows.
- The report states come from the form, not the database: the default line (GPT-6.3 Astra, 100,000 requests) has savings over $1,000 a month ("Email me this report", Meterline prominent with the call box); `EFFICIENT` (GPT-6 Luna, 1,000 requests, "Cheapest that works") is a grade A with nothing to save (price-drop form, no call box); `EFFICIENT_WITH_METERLINE` is the same at 300,000,000 requests (price-drop form with the call box). A price or tier change can move them: check the state's headings first when one of these tests fails.
- The zod check is two tests run in order: the report page's own scripts (at load and while its form is used) must have no zod, with Next's prefetch of `/` held back; the next pins the intended prefetch: nothing prefetches `/` while "Grade your own LLM bill" is out of view, and the chunks added once it is in view are requested after that prefetch and are the home page's own (zod's may be among them; that is allowed). If the first fails, the second is skipped.
- No email is ever sent here (no Upstash, no Resend): the lead tests check what the visitor sees and the `leads` rows, and `emailed_at` stays null.
- The honeypot (`input[name="rs_extra"]`) is the one element found by an attribute: it has no role or name on purpose. The structure test does not ask a control inside an `aria-hidden` subtree for a name, but fails if Tab can reach it.
- No test switch in app code. The servers get the no-keys setup through `webServer.env` (AI key, Upstash and Resend blanked; a variable already set wins over `.env.local`) and `NEXT_PUBLIC_SITE_URL=http://localhost:3491`, which is inlined at build time, so canonical and share URLs point at the test server.
- The suite replaces the build in this checkout's `.next` (its canonical and share links say `http://localhost:3491`) and its teardown deletes `.next/BUILD_ID`, so a later plain `npm run start` refuses to run instead of serving it. Never run the suite while another server is serving from this checkout's `.next`.
- The browser may reach only localhost: the `outside` fixture (and `rawPage`) aborts anything else and fails the test. Never click the X or LinkedIn links. The `request` fixture is wrapped the same way (a non-local URL throws) and follows no redirect (`maxRedirects: 0`), so a status or header check sees the first response.
- Link-preview bots (Twitterbot, LinkedInBot, Slackbot, facebookexternalhit and the rest of Next's HTML-limited list) never get the cached page: Next renders every request of theirs afresh (`shouldForceDynamicPPRRender` in `next/dist/build/templates/app-page-runtime.js`), sent `private, no-cache, no-store`. `http.spec.ts` checks the head for each; `db-down.spec.ts` pins that in an outage a bot gets a 500 that is not cached while people get the cached page (accepted behaviour, not a defect).
- The form is `inert` until the saved draft is read: go through `openForm` before typing, or the text is dropped.
- `getByLabel("Model")` also matches the quality radios ("Must stay frontier"…): pass `{ exact: true }`. `getByRole("status")` also matches the sliders' readouts.
- Native selects are driven by typeahead (`keyboard.type("OpenA")`) on every platform: in macOS headless Chromium an arrow key on a closed select opens the system menu and changes nothing. Arrow keys are exercised on the quality radio group instead.
- The database-down server's URL uses port 9 on 127.0.0.1 as the closed port; if something listens there, `db-down.spec.ts` breaks. Both servers read one page cache (`.next`): the 500 test uses a never-requested ID, and the outage test relies on :3492 serving a page :3491 cached. Recovery inside one process is not tested: that database never comes back.
- `test.fail(…)` marks a known defect with its reason, and the test holds only the assertion expected to fail (setup and must-pass checks live in a separate test), so it cannot hide another failure. Today only the two JavaScript-off 404 bodies use it. A fixture's teardown check inside an expected failure would be hidden too, so those tests open their own JavaScript-off context (outside requests still blocked) and the must-pass 404 tests load the same pages through `rawPage`, whose teardown reports any outside request. When a defect is fixed, Playwright reports the test as failed ("expected to fail, but passed"): delete the `test.fail` line.
- Locate by role, label and accessible name, never by CSS class or the home page's headline text (it changes). On the home page, nothing may depend on how many links or headings mention "grade": the hero's "Grade my LLM bill" link and the FAQ share the page with the form (the landing page is merged; the suite runs against it).

## Last updated
2026-12-21
