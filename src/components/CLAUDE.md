# components

## Purpose
UI. `form/` is the workload form (client): `Calculator` owns the draft and local storage, `WorkloadForm` and `LineEditor` render it, and `draft.ts` / `saved.ts` hold the pure logic. `report/` is the report view (server components only): `Report` renders an `EngineResult`, and `format.ts` / `view.ts` hold the pure logic.

## Run / test
- `npx vitest run src/components` — pure helper tests (no DOM library; test helpers, not components)
- `npm run dev` — check the form in a browser at `/`; the report needs a server page that renders `<Report result workload modelNames />` (build the result with `runEngine(workload, engineData)`, the names with `modelNamesFrom(snapshot)`)

## Debug
- Saved form lives in local storage under `workload:v1`; delete that key to start empty.
- A saved value that fails `draftWorkloadSchema` as a whole is ignored silently and the form starts empty.

## Landmines
- Never make a line ID (`newId()` in `draft.ts`: `crypto.randomUUID()`, or `getRandomValues` on plain-HTTP origins where `randomUUID` is missing) during render: the home page is prerendered (Cache Components), and Next treats it as a prerender error (`node_modules/next/dist/docs/messages/next-prerender-crypto-client.md`). Line IDs are made in effects or event handlers.
- Client files must not import the snapshot, `data/tiers`, or `engine/`; `page.tsx` passes `ModelChoice[]` down instead.
- Nothing is written to `workload:v1` before it has been read: `Calculator` keeps the form `inert` and ignores changes until the saved draft is loaded, or a fast edit would overwrite it.
- Saving is per line (`forSave` in `saved.ts`): a line valid on its own is saved as it is; an invalid line (only possible as an emptied token field, which is `NaN` in the draft) keeps its last saved version, or an empty line with the same id. One bad field never blocks saving the other lines.
- Whole-number fields round and clamp on input (`wholeNumber` in `draft.ts`, bounds from `LIMITS` in `schema/workload.ts`), so the draft never holds a fraction, a negative, or an over-limit value.
- A saved model that is no longer in the catalogue is cleared on load (`clearUnknownModels`), so the user chooses again instead of carrying an unknown ID.
- Theme colours are the names in `app/globals.css` `@theme`; no raw hex in components.
- `report/` has no `"use client"` and must keep none: it imports `@/engine` and `@/data` directly, which is fine only on the server. Interactivity is native `<details>`; the chart is static SVG.
- The waterfall is drawn twice (`Waterfall.tsx`): upright bars from `sm` up, a sideways chart below `sm` so names and values get a full row at 375 px. A change to one usually needs the other; the hidden one is `display:none`, so screen readers get one.
- `verdict` reads "low letter" as C, D or F: a B with under $50 at stake is "Already efficient", not "inefficient".
- A line's notes can repeat (two models with the same note); `LineBreakdown` dedupes them before rendering.
- Source links show only the host; the path is in an `sr-only` span so links to one host stay distinguishable.
- The form's task and quality wording is copied into `LineBreakdown.tsx` (the form does not export it); change both together.

## Last updated
2026-12-21
