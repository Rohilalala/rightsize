# app

## Purpose
Routes: `/` (the form), `/r/[id]` (the public report), the app-wide `not-found.tsx`, and `actions.ts` (Server Functions). Pages compose `components/`; storage lives in `server/`.

## Run / test
- `npm run dev`, open `/`; Calculate needs `DATABASE_URL` in `.env.local`.
- `npm run build && npm run start`: see a report as visitors get it (`x-nextjs-cache`, status codes). Create the report in `next dev` first: a production build's `createReport` answers `rate_limited` until the per-IP limiter replaces the placeholder in `actions.ts`.

## Debug
- A report URL shows "This report could not be loaded" (HTTP 500): the database read failed; the server log has `Report store read failed` with the SQLSTATE. Nothing is cached; the next request tries again.
- A report inserted by hand right after its URL gave a 404: a missing ID is cached for 1 second, then served stale once while it re-renders. Request it again.
- After `next build` every report re-renders on its first request: the page cache belongs to one build.
- `next dev` only: a database failure on `/r/[id]` also logs `InvariantError: Route "/r/[id]" did not produce a static shell…` (dev's `ensureStatic` check on a render that threw). Production logs only the store's line and Next's `⨯ Error: Report store read failed`.

## Landmines
- `/r/[id]` is static output made on its first request (`ensureStatic = "navigation"`; `generateStaticParams` returns the placeholder `_`, which is not a valid ID). Never read `cookies()`, `headers()`, `searchParams` or uncached data there, and never put the report behind `<Suspense>` or a `loading.tsx`: a streamed report is sent twice in the page payload, and a 404 or 500 status is only possible before streaming starts. The build fails if request-time work sneaks in.
- `load()` in `r/[id]/page.tsx` sets the lifetime per outcome: `"max"` for a report, `{ stale: 30, revalidate: 1, expire: 300 }` for a missing ID (the shortest `"navigation"` accepts). A database error throws, is never cached, and reaches `r/[id]/error.tsx` as a 500.
- Every distinct `/r/<anything>` URL becomes a page-cache entry, 404s included (about 7 KB on disk each when self-hosted), so a scan of random IDs grows the cache.
- `metadata` in `r/[id]/page.tsx` is a placeholder (title, `noindex, follow`); the sharing task replaces it.
- `not-found.tsx` serves missing reports and unmatched URLs alike, and Next sends it with every page: keep it a small server component.
- The report's "Tell me when prices drop" and "Book a call" links point to `#save`, which has no target until the lead form lands.
- The 500 response is Next's error shell; the message appears when the browser renders `error.tsx` (needs JavaScript). In production the console then shows React's redacted server-error notice (#441); that is expected.

## Last updated
2026-12-21
