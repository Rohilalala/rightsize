# app

## Purpose
Routes: `/` (landing copy around the form; its words are in `landing.ts`), `/r/[id]` (the public report), the app-wide `not-found.tsx`, and `actions.ts` (Server Functions). Pages compose `components/`; storage lives in `server/`.

## Run / test
- `npm run dev`, open `/`; Calculate needs `DATABASE_URL` in `.env.local`.
- `npm run build && npm run start`: see a report as visitors get it (`x-nextjs-cache`, status codes). Calculate works there without Upstash: the `report` limit fails open (checked 2026-12-21 with the local database).

## Debug
- A report URL shows "This report could not be loaded" (HTTP 500): the database read failed; the server log has `Report store read failed` with the SQLSTATE. Nothing is cached; the next request tries again.
- A report inserted by hand right after its URL gave a 404: a missing ID is cached for 60 seconds, then served stale once while it re-renders. Request it again after a minute. A report made through the form never meets this: its ID is made at insert and first revealed in `createReport`'s answer.
- A 404 for a missing report has only `<meta name="robots" content="noindex">` in its HTML head; its title and description are in the RSC payload and appear once React renders. It was the same before `generateMetadata` existed.
- After `next build` every report re-renders on its first request: the page cache belongs to one build.
- `next dev` only: a database failure on `/r/[id]` also logs `InvariantError: Route "/r/[id]" did not produce a static shell…` (dev's `ensureStatic` check on a render that threw). Production logs only the store's line and Next's `⨯ Error: Report store read failed`.

## Landmines
- `/`'s words live in `landing.ts` and, word for word, in `LANDING_COPY.md` at the repo root (a graded file). `landing.test.ts` fails if a page string is missing from the Markdown, the headline passes 10 words or the subheadline 25, or a required FAQ question goes. Change both together.
- The FAQ makes claims about the code: what is stored and where (local storage, `reports`, `leads`, rate-limit keys), what the public report shows, and what the engine does not model or under-claims. Re-read it when storage, logging, intake, rate limits, or engine assumptions change.
- Tailwind 4's `transition-colors` also transitions `outline-color`, so on the accent button the focus ring fades in from white (its `currentColor`). Focusable elements use `transition-[color,background-color]` instead, as the form, share bar, lead form, `/`'s call to action and `not-found.tsx` do. `r/[id]/error.tsx` still has `transition-colors`, left for the agent placing the lead form.
- `/` must stay static (`○ /` in `next build`): no request data, no uncached reads in `page.tsx`.
- `/r/[id]` is static output made on its first request (`ensureStatic = "navigation"`; `generateStaticParams` returns the placeholder `_`, which is not a valid ID). Never read `cookies()`, `headers()`, `searchParams` or uncached data there, and never put the report behind `<Suspense>` or a `loading.tsx`: a streamed report is sent twice in the page payload, and a 404 or 500 status is only possible before streaming starts. Only `next dev` checks the report branch for request-time work: the build renders only the placeholder `_`, which is a 404 before any read. After changing the page, open a real report in `next dev` and watch the terminal.
- `loadReport()` in `r/[id]/load.ts` is the route's one reader: the page, its `generateMetadata`, and the preview image's `generateImageMetadata` and `Image` all call it, and `use cache` shares the call, so a first render reads the database once (counted with a temporary log). Lifetime per outcome: `"max"` for a report, `{ stale: 30, revalidate: 60, expire: 300 }` for a missing ID (`"navigation"` refuses stale under 30 s and expire under 5 minutes). A database error throws, is never cached, and reaches `r/[id]/error.tsx` as a 500, from metadata or the page alike. Do not give the metadata or the image a reader of their own.
- Every distinct `/r/<anything>` URL becomes a page-cache entry, 404s included (about 7 KB on disk each when self-hosted), so a scan of random IDs grows the cache.
- `generateMetadata` returns `reportMetadata(result, url)` (`components/share/summary.ts`) with the canonical `siteUrl()` + `/r/{id}`; it sets no image URLs (`opengraph-image.tsx` adds `og:image`, and Next copies it to `twitter:image`). A missing ID calls `notFound()` there as well. The page is static, so every tag is in the HTML `<head>`; check with `curl`, since link-preview crawlers run no JavaScript.
- `instant = false` on the report page: it reads `params` above any `<Suspense>` by design, and dev's Instant Navigation check reports that as a console error on every client navigation. `false` opts the route out of instant validation entirely, the navigation check and Cache Components' static-shell check alike (`node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/instant.md`, "Disabling instant" and "Disabling static shell validation"); `ensureStatic = "navigation"` is a separate check and still flags request-time work in dev (checked with a `cookies()` probe).
- Element IDs on the report start with `report-{id}-` (`idPrefix`, passed to `Report` and `ShareBar`): Next keeps a previous report alive, hidden, after a client navigation to another, so fixed IDs would repeat in the document. React's `useId` in a Server Component restarts its count on every request, so it would repeat too.
- `not-found.tsx` serves missing reports and unmatched URLs alike, and Next sends it with every page: keep it a small server component.
- The lead form sits after the report and before the share bar, server-rendered into the page's HTML (no Suspense). Its section's ID is `report-{id}-save`, the target of the report's "Tell me when prices drop for my stack" and "Book a call with Meterline" links; every other ID in it is `report-{id}-lead-…`, so two live report pages never share an ID and each link reaches its own report's form. The form cannot switch variant from the link: the page and `Report` both take `leadFormFor()` (`components/report/view.ts`), one decision for which links show and which form is offered.
- `next.config.ts` sets `logging.serverFunctions: false`: by default `next dev` logs every Server Function call with its arguments (a lead's email and company, a workload's labels). Never turn it back on.
- The 500 response is Next's error shell; the message appears when the browser renders `error.tsx` (needs JavaScript). In production the console then shows React's redacted server-error notice (#441); that is expected.

## Last updated
2026-12-21
