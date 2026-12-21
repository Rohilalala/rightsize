# components

## Purpose
Client UI. `form/` is the workload form: `Calculator` owns the draft and local storage, `WorkloadForm` and `LineEditor` render it, and `draft.ts` / `saved.ts` hold the pure logic. `report/LeadForm.tsx` is the email capture shown below a report's results; `report/leadOutcome.ts` holds its pure parts (the form → action input, the email check, the answer → what is shown).

## Run / test
- `npx vitest run src/components` — pure helper tests (`report/leadOutcome.test.ts` among them), plus `report/LeadForm.test.ts`, which checks the server-rendered markup with `react-dom/server` (no DOM library). Focus moving and typed values surviving are browser-only checks, listed for the planned Playwright end-to-end test.
- `npm run dev` — check the form in a browser at `/`

## Debug
- Saved form lives in local storage under `workload:v1`; delete that key to start empty.
- A saved value that fails `draftWorkloadSchema` as a whole is ignored silently and the form starts empty.
- `LeadForm` without a database: pass a stub Server Action as its `action` prop on a temporary page (never committed); the real `saveLead` answers `"server"` when `DATABASE_URL` is unset.

## Landmines
- Never make a line ID (`newId()` in `draft.ts`: `crypto.randomUUID()`, or `getRandomValues` on plain-HTTP origins where `randomUUID` is missing) during render: the home page is prerendered (Cache Components), and Next treats it as a prerender error (`node_modules/next/dist/docs/messages/next-prerender-crypto-client.md`). Line IDs are made in effects or event handlers.
- Client files must not import the snapshot, `data/tiers`, or `engine/`; `page.tsx` passes `ModelChoice[]` down instead.
- Nothing is written to `workload:v1` before it has been read: `Calculator` keeps the form `inert` and ignores changes until the saved draft is loaded, or a fast edit would overwrite it.
- Saving is per line (`forSave` in `saved.ts`): a line valid on its own is saved as it is; an invalid line (only possible as an emptied token field, which is `NaN` in the draft) keeps its last saved version, or an empty line with the same id. One bad field never blocks saving the other lines.
- Whole-number fields round and clamp on input (`wholeNumber` in `draft.ts`, bounds from `LIMITS` in `schema/workload.ts`), so the draft never holds a fraction, a negative, or an over-limit value.
- A saved model that is no longer in the catalogue is cleared on load (`clearUnknownModels`), so the user chooses again instead of carrying an unknown ID.
- `LeadForm` imports nothing from `server/` but the `saveLead` action; its outer element keeps `id="save"`, which report links point to. Render it only after results are shown.
- The lead form has one success message, true in every case ("Saved. We are emailing you the link now. …"). The action never says whether the email went out or the address was already stored; do not add a branch that does.
- The lead form's honeypot input is named `rs_extra` (a name no autofill or password manager fills; `website` could be filled from a saved identity) and is sent to the action as `website`. It is off-screen, `aria-hidden`, `tabIndex={-1}`, `autoComplete="off"`, never `display:none` or `type="hidden"` (simple bots skip those). A filled honeypot gets a normal-looking success and nothing is stored.
- The lead form keeps `method="post"`: before hydration, or without JavaScript, the browser submits it itself, and as GET the email, company and role would land in the URL, history and request logs. A plain POST to the page re-renders it (200); nothing is stored or echoed. On a request-time page with Suspense, the form is not even shown without JavaScript.
- Theme colours are the names in `app/globals.css` `@theme`; no raw hex in components.

## Last updated
2026-12-21
