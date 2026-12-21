# src

## Purpose
All application code. `engine/` is the pure cost engine; everything else wraps it. Layout is in `docs/2026-12-18-plan.md` under "File Structure".

## Run / test
- `npm test` — all unit tests (`*.test.ts` beside the code)
- `npx vitest run src/engine` — engine only

## Debug
- Next.js APIs differ from older versions: read `node_modules/next/dist/docs/` before using one.

## Landmines
- `engine/` imports only from `engine/`, `schema/`, and `data/`. Logic the engine and a client file must share lives in `schema/` as a leaf with no imports (`schema/fit.ts`, whether a request fits a model).
- Server-only code (`server/`, `intake/call.ts`) must never be imported by a client component; from `intake/` the browser gets only `intake/shared.ts`.

## Last updated
2026-12-21
