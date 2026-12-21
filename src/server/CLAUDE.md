# server

## Purpose
Server-only code: the database (`db/`), report IDs and storage (`reports.ts`), and the create-report logic (`create-report.ts`) behind `app/actions.ts`. Nothing here may be imported by a client component; every module that touches the database starts with `import "server-only"`.

## Run / test
- `npx vitest run src/server` — unit tests; no database, no network, no `DATABASE_URL`
- `npm run db:generate` — write a SQL migration into `drizzle/` from `db/schema.ts` (needs no database); commit it
- `npm run db:migrate` — apply `drizzle/` to the database in `DATABASE_URL`

## Debug
- `DATABASE_URL is not set`: thrown on the first query, never at import or build. `next dev` reads it from `.env.local`; drizzle-kit does not read `.env.local`, so export it in the shell before `npm run db:migrate`.
- A `"server"` result from `createReport`: the server log has `createReport failed` with only the error's `name` and the Postgres SQLSTATE `code` (e.g. `23505`); the client only ever sees `"server"`. A config error such as a missing `DATABASE_URL` logs as `{ name: "Error" }`; it also throws, with its message, from the first `getReport`.
- A report that exists but shows as not found: the server log has `A stored report failed validation` with the failing key paths. `getReport` treats a row that fails its schema as missing.
- `createReport` always answers `"rate_limited"` in a production build: the placeholder `allow` in `app/actions.ts` is closed there until the per-IP limiter is wired.
- TLS errors (`SSL_NOT_SUPPORTED`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, `ERR_TLS_CERT_ALTNAME_INVALID`): every host but `localhost`, `127.0.0.1` and `[::1]` gets verified TLS (chain and host name), whatever the URL's `sslmode` says. A provider with its own CA, such as Supabase, fails until `DATABASE_CA_CERT` holds that CA's PEM.
- Queries hang through Supabase's pooler (port 6543): see the options in `db/client.ts` (`max_pipeline: 1`, `query_timeout`), from the "Connection poolers" section of `node_modules/postgres/README.md`.

## Landmines
- Never log a caught database error, the input, or a stored row: Drizzle's query error carries the SQL and its parameters (the user's workload). Log the name and SQLSTATE, or key names, as `create-report.ts` and `reports.ts` do.
- Database TLS is verified by default (`DATABASE_CA_CERT`, else the system trust store). Unverified TLS needs `DATABASE_TLS_ALLOW_UNVERIFIED` exactly `"true"`, logs `UNVERIFIED_WARNING` once, and is refused when the URL asks for verification; never make it the default or pass `rejectUnauthorized: false`.
- `db/tls.ts` has no `server-only` because `drizzle.config.ts` imports it; keep it pure. drizzle-kit takes `ssl` only with separate credential fields, so `drizzle.config.ts` splits the URL and drops its query parameters.
- Next resolves `server-only` itself; it is not installed. A test that imports a file here must `vi.mock("server-only", () => ({}))` and mock `@/server/db/client` so the real client never loads.
- The transaction pooler has no prepared statements: `prepare: false` in `db/client.ts` must stay.
- `createReportWith` treats SQLSTATE `23505` (the first five-character `code` in the error's `cause` chain) as an ID collision (Drizzle wraps the driver's error) and retries once with a new ID. A second unique index on `reports` would be retried the same way.
- `reports` never holds personal data; email, company and role go in `leads`. Both tables have row-level security on with no policies, so Supabase's Data API cannot reach them; the app reads them only from the server as the owning role. Do not add policies for `anon`.
- `drizzle/` is generated and excluded from Biome. Change `db/schema.ts`, run `npm run db:generate`, commit the output; never hand-edit it.
- Call `newReportId` only in a Server Action or after request data. In a Server Component render it trips Next's prerender crypto error (`node_modules/next/dist/docs/messages/next-prerender-crypto.md`).

## Last updated
2026-12-21
