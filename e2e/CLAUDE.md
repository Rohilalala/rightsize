# e2e

## Purpose
Playwright suite against a production build (`next build` + `next start`) and a real Postgres: the main path, status codes and caching, sharing, page structure, phone layout and a keyboard pass. It is not part of `npm test` (Vitest includes only `src/` and `scripts/`) and not in CI, which has no database.

## Run / test
- Local Postgres, once: `docker run -d --name rightsize-e2e-pg -e POSTGRES_PASSWORD=e2e -p 5544:5432 postgres:17`
- `export DATABASE_URL=postgres://postgres:e2e@localhost:5544/postgres && npm run db:migrate`
- `npm run test:e2e` — builds, starts :3491 (real database) and :3492 (same build, database on a closed port), runs every spec in Chromium at 1280 × 800 and `layout.spec.ts` at 375 × 667. About 20 s with the build.
- One file: `npm run test:e2e -- e2e/http.spec.ts`; one test: `npm run test:e2e -- -g "Enter pressed twice"`; one project: `npm run test:e2e -- --project=phone`
- Browser: `@playwright/test` is pinned to 1.65.2 (Chromium revision 1255); `npx playwright install chromium` if it is missing.

## Debug
- Stops at once with `DATABASE_URL is not set…`: the suite reads `DATABASE_URL` from the shell only, never from `.env.local`, so it cannot write test rows into whatever database `.env.local` points at.
- `http://localhost:3491 is already used`: a server you left running (or another worktree) holds 3491 or 3492. The suite never reuses a running server: it could be an older build.
- A failed test leaves `test-results/<test>/`: `error-context.md` (the page's accessibility snapshot) and `trace.zip` (`npx playwright show-trace <path>`).
- Server logs print as `[WebServer]` lines. From :3492, `Report store read failed`, `Report store save failed` and `createReport failed` are expected; so is `Rate limiting is not configured` from both.
- `relation "reports" does not exist`: run `npm run db:migrate` with the same `DATABASE_URL`.
- `Process from config.webServer was not able to start`: usually `next build` failed. It type-checks every `**/*.ts` file, `e2e/` included, so a type error in a spec stops the build; run `npm run typecheck`.

## Landmines
- The database may be shared: every report a test makes carries the `marker` fixture's token in a line label, and counts and deletes match only that token. Never count or delete all rows.
- No test switch in app code. The servers get the no-keys setup through `webServer.env` (AI key, Upstash and Resend blanked; a variable already set wins over `.env.local`) and `NEXT_PUBLIC_SITE_URL=http://localhost:3491`, which is inlined at build time, so canonical and share URLs point at the test server.
- The suite builds into the project's own `.next`: after `npm run test:e2e`, a plain `npm run start` serves that build, whose canonical and share links say `http://localhost:3491`. Run `npm run build` first.
- The browser may reach only localhost: the `outside` fixture (and `rawPage`) aborts anything else and fails the test. Never click the X or LinkedIn links.
- The form is `inert` until the saved draft is read: go through `openForm` before typing, or the text is dropped.
- `getByLabel("Model")` also matches the quality radios ("Must stay frontier"…): pass `{ exact: true }`. `getByRole("status")` also matches the sliders' readouts.
- In macOS headless Chromium an arrow key on a closed native select opens the system menu and changes nothing; `a11y.spec.ts` types the option there (typeahead) and presses ArrowDown elsewhere.
- The database-down server's URL uses port 9 on 127.0.0.1 as the closed port; if something listens there, `db-down.spec.ts` breaks. Its tests use a never-requested ID, so no page cached by :3491 can answer. Recovery inside one process is not tested: that database never comes back.
- `test.fail(…)` marks a known app defect with its reason. When the defect is fixed, Playwright reports the test as failed ("expected to fail, but passed"): delete the `test.fail` line.
- Locate by role, label and accessible name, never by CSS class or the home page's headline text (it changes).

## Last updated
2026-12-21
