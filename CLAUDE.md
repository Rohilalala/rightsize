# rightsize

@AGENTS.md

## Purpose
Take-home build: a web app that grades an LLM workload's spend and shows sourced savings per lever. Design and plan live in `docs/`; read both before any task.

## Run / test
- `npm run dev` — dev server on :3000
- `npm run lint` — Biome
- `npm run typecheck` — `next typegen && tsc --noEmit`
- `npm test` — Vitest; no secrets, no network
- `npm run test:e2e` — Playwright against a production build and a local Postgres; needs `DATABASE_URL` exported (see `e2e/CLAUDE.md`)
- `npm run build` — production build
- `npm run eval:intake` — real model calls for choosing `INTAKE_MODEL`; prints its plan and worst-case cost, and spends the OpenAI balance or gateway budget only with `INTAKE_EVAL_CONFIRM=yes` and at most $0.25 worst case (see `src/intake/CLAUDE.md`)

## Debug
- Dev server says Ready but every request hangs: `rm -rf .next`, restart.
- A test cannot resolve `@/…`: the alias is set in `vitest.config.mts`, not read from `tsconfig.json`.
- `next dev` does not log Server Function calls: `next.config.ts` sets `logging.serverFunctions: false`, because by default each call is logged with its arguments (a lead's email and company, a workload's labels). Debug an action with a temporary fixed-string log, never by turning that back on.

## Landmines
- `src/engine/` must stay pure: no `next`, `react`, `ai`, database, or `fetch` imports.
- AI is called in one file only: `src/intake/call.ts`.
- Every price and tier entry needs `sourceUrl` and `checkedOn`; never enter a number from memory.
- `.gitignore` ignores `.env*` except `.env.example`.
- Vitest 5 needs `@types/node` 22 or 24+; the scaffold's `^20` breaks `npm install`.
- Bare `tsc --noEmit` fails on a fresh clone (`Cannot find name 'LayoutProps'`): Next generates those global types. Always use `npm run typecheck`.
- Commits: Conventional Commits, no AI trailers.

## Last updated
2026-12-21
