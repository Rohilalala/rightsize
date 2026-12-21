# server

## Purpose
Server-only code: the database (`db/`), report IDs and storage (`reports.ts`, checked by `result-schema.ts`), the create-report logic (`create-report.ts`), lead capture (`leads.ts`) and the report email (`email.ts`), all behind `app/actions.ts`. Nothing here may be imported by a client component; every module that touches the database starts with `import "server-only"`.

## Run / test
- `npx vitest run src/server` — unit tests; no database, no network, no `DATABASE_URL`
- `npm run db:generate` — write a SQL migration into `drizzle/` from `db/schema.ts` (needs no database); commit it
- `npm run db:migrate` — apply `drizzle/` to the database in `DATABASE_URL`. Run it against the direct port (5432), not the transaction pooler (6543), as the same database user as the app.

## Debug
- `DATABASE_URL is not set`: thrown by `db()` on first use, never at import or build; the store logs it only as `Report store read failed` / `save failed` with `{ name: "Error" }`, so check the variable first. `next dev` reads it from `.env.local`; drizzle-kit does not read `.env.local`, so export it in the shell before `npm run db:migrate`.
- A `"server"` result from `createReport`: the server log has `createReport failed` with the error's `name`, and, for a database failure, `Report store save failed` with `name` and the Postgres SQLSTATE `code` (Drizzle's query error has the name `Error`). The client only ever sees `"server"`.
- A report that exists but shows as not found: the server log has `A stored report failed validation` with the failing key paths (`result-schema.ts`). If there is no such line and every report is missing, the app is connecting as a user that does not own the tables (see Landmines).
- `"rate_limited"` from `createReport` or `saveLead`: the per-IP limits in `ratelimit.ts` (reports 20 an hour, leads 5 an hour). Both fail open, so without Upstash nothing is limited.
- A `"server"` result from `saveLead`: the log has `saveLead failed` with a class-like error `name` only, plus `Lead store save failed` (`name`, SQLSTATE `code`) or `Report store read failed` for the database cause.
- A lead saved but no email (`emailed: false`): `Email is not configured: …` once per process means `RESEND_API_KEY` or `EMAIL_FROM` is unset; `Report email was not sent` carries Resend's error code (`invalid_from_address`: `EMAIL_FROM` is not on a domain verified in Resend); `NEXT_PUBLIC_SITE_URL is not set: no report email.` means no link could be built. A repeat of the same (report, email, kind) is never emailed again, by design.
- TLS errors (`SSL_NOT_SUPPORTED`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, `ERR_TLS_CERT_ALTNAME_INVALID`): any URL but a plain single-host `localhost`, `127.0.0.1` or `[::1]` URL gets verified TLS (chain and host name), whatever its `sslmode` says; a plain local URL decides for itself. A provider with its own CA, such as Supabase, fails until `DATABASE_CA_CERT` holds that CA's PEM.
- `DATABASE_URL is not a valid URL`: the URL has a raw `#`, `\`, whitespace or a control character, is not `postgres://`/`postgresql://`, or `new URL` cannot parse it (a host list with ports). Percent-encode special characters in the password.
- Queries hang through Supabase's pooler (port 6543): see the options in `db/client.ts` (`max_pipeline: 1`, `query_timeout`), from the "Connection poolers" section of `node_modules/postgres/README.md`.

## Landmines
- Never log a caught database error, the input, or a stored row: Drizzle's query error carries the SQL and its parameters (the user's workload). Log the name and SQLSTATE, or key names, as `create-report.ts` and `reports.ts` do.
- Database TLS is verified by default (`DATABASE_CA_CERT`, else the system trust store). Unverified TLS needs `DATABASE_TLS_ALLOW_UNVERIFIED` exactly `"true"`, logs `UNVERIFIED_WARNING` once, and is refused when the URL asks for verification; never make it the default or pass `rejectUnauthorized: false`.
- `db/tls.ts` has no `server-only` because `drizzle.config.ts` imports it; keep it pure. drizzle-kit takes `ssl` only with separate credential fields, so `drizzle.config.ts` splits a remote URL and drops its query parameters; a local URL is passed whole.
- Next resolves `server-only` itself; it is not installed. A test that imports a file here must `vi.mock("server-only", () => ({}))` and mock `@/server/db/client` so the real client never loads.
- The transaction pooler has no prepared statements: `prepare: false` in `db/client.ts` must stay.
- A store never lets a driver or Drizzle error out (Drizzle's message holds the SQL and parameters, and creating the client can echo connection-string values): `db()` and the query both run inside its `try`; it logs `{ name, code }` and throws a fixed error with no cause. `save` throws `ReportIdTaken` for SQLSTATE `23505`, and `createReportWith` retries only that, once; after any other error the insert may have committed. A second unique index on `reports` would be retried the same way.
- Special characters in the database password must be percent-encoded in `DATABASE_URL`; `db/tls.ts` rejects a raw `#`, `\` or whitespace, because `new URL` and postgres.js split such URLs differently and the TLS decision must use the host the driver connects to.
- The app and the migration must use the same database user. Row-level security with no policies hides every row from any role that does not own the table, so a different user sees every report as not found.
- `getReport` returns the row as parsed by `result-schema.ts`, not the raw row. When the engine's `EngineResult` changes, update the schema: its `satisfies` and `result-schema.test.ts` fail until it matches.
- A permanent report URL must keep loading. When the engine adds a field, add it to `result-schema.ts` with a default (never as a plain required key, which turns every older row into "not found"), add a new frozen fixture `fixtures/stored-result-v<N>.json` made by `runEngine` with its loading test, and never edit or remove an old fixture.
- `reports` never holds personal data; email, company and role go in `leads`. Both tables have row-level security on with no policies, so Supabase's Data API cannot reach them; the app reads them only from the server as the owning role. Never add policies for the public `anon` role.
- `drizzle/` is generated and excluded from Biome. Change `db/schema.ts`, run `npm run db:generate`, commit the output; never hand-edit it.
- Never log anything a visitor typed: no email, company, role or label, and no caught error's message (it can quote them). `leads.ts` logs only a name shaped like `TypeError`, `email.ts` only Resend's error code. Never set `RESEND_DEBUG=true` in production: Resend then logs the provider's whole error, whose message can quote the recipient (`logError` in `node_modules/resend/dist/index.mjs`).
- The email holds only the grade, score, savings and the report URL; nothing the visitor typed goes in it. The link's origin is `NEXT_PUBLIC_SITE_URL`, which Next inlines at build time on the server too, so set it before `next build`. Without it, the request's Host is used only when it is `localhost`, `127.0.0.1` or `[::1]` (`siteOrigin` in `email.ts`): a client sets its own Host, so any other value would let anyone have us email a link to their server.
- `leadStore.save` is `insert … on conflict (report_id, email, kind) do nothing returning id`: an empty result is `"exists"`, and only `"created"` sends the email. A lead needs a real report (`isReportId`, then a lookup) because `leads.report_id` references `reports.id`.
- Call `newReportId` only in a Server Action or after request data. In a Server Component render it trips Next's prerender crypto error (`node_modules/next/dist/docs/messages/next-prerender-crypto.md`).

## Last updated
2026-12-21
