# components

## Purpose
Client UI. `form/` is the workload form: `Calculator` owns the draft and local storage, `WorkloadForm` and `LineEditor` render it, and `draft.ts` / `saved.ts` hold the pure logic.

## Run / test
- `npx vitest run src/components` — pure helper tests (no DOM library; test helpers, not components)
- `npm run dev` — check the form in a browser at `/`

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

## Last updated
2026-12-21
