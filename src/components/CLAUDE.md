# components

## Purpose
Client UI. `form/` is the workload form: `Calculator` owns the draft and local storage, `WorkloadForm` and `LineEditor` render it, and `draft.ts` / `saved.ts` hold the pure logic.

## Run / test
- `npx vitest run src/components` — pure helper tests (no DOM library; test helpers, not components)
- `npm run dev` — check the form in a browser at `/`

## Debug
- Saved form lives in local storage under `workload:v1`; delete that key to start empty.
- A saved value that fails `draftWorkloadSchema` is ignored silently and the form starts empty.

## Landmines
- Never call `crypto.randomUUID()` during render: the home page is prerendered (Cache Components), and Next treats it as a prerender error (`node_modules/next/dist/docs/messages/next-prerender-crypto-client.md`). Line IDs are made in effects or event handlers.
- Client files must not import the snapshot, `data/tiers`, or `engine/`; `page.tsx` passes `ModelChoice[]` down instead.
- An emptied token field is `NaN` in the draft; such a draft is not saved, so a reload keeps the last valid one.
- Theme colours are the names in `app/globals.css` `@theme`; no raw hex in components.

## Last updated
2026-12-21
