# components

## Purpose
UI. `form/` is the workload form (client): `Calculator` owns the draft and local storage and sends a valid workload to `createReport`, `DescribeBox` (the optional AI helper), `WorkloadForm` and `LineEditor` render it, and `draft.ts` / `saved.ts` / `merge.ts` / `outcome.ts` hold the pure logic. `report/` is the report view (server components only): `Report` renders an `EngineResult`, and `format.ts` / `view.ts` hold the pure logic. Task, quality, and tier wording lives in `src/schema/labels.ts`, shared with the engine.

## Run / test
- `npx vitest run src/components` — pure helper tests (no DOM library; test helpers, not components)
- `npm run dev` — check the form in a browser at `/`; Calculate stores a report (needs `DATABASE_URL`) and opens it at `/r/{id}` (`app/r/[id]/page.tsx` renders `<Report result workload modelNames />`)

## Debug
- Saved form lives in local storage under `workload:v1`; delete that key to start empty. The AI helper's text lives under `describe:v1`.
- The AI helper says "switched off" locally: `/api/intake` answers `disabled` without `INTAKE_MODEL` and `AI_GATEWAY_API_KEY` (see `intake/CLAUDE.md`).
- A saved value that fails `draftWorkloadSchema` as a whole is ignored silently and the form starts empty.
- Calculate shows "Something went wrong on our side…": `createReport` answered `server` or the call threw (network); the server log has `createReport failed`. In a production build it answers `rate_limited` until the per-IP limiter replaces the placeholder in `app/actions.ts`.

## Landmines
- Never make a line ID (`newId()` in `draft.ts`: `crypto.randomUUID()`, or `getRandomValues` on plain-HTTP origins where `randomUUID` is missing) during render: the home page is prerendered (Cache Components), and Next treats it as a prerender error (`node_modules/next/dist/docs/messages/next-prerender-crypto-client.md`). Line IDs are made in effects or event handlers.
- Client files must not import the snapshot, `data/tiers`, or `engine/`; `page.tsx` passes `ModelChoice[]` down instead.
- `Calculator`'s pending state is `useTransition`, not `useState`: it stays true through `createReport` and the navigation to the report, and it resets by itself when the transition ends. Next keeps the home page alive (Activity) after navigating away, so a hand-set `pending` left `true` on success would come back on Back as a stuck "Calculating…".
- A `createReport` result or a thrown call becomes `{ navigateTo }` or `{ message }` in `outcome.ts` (`reportOutcome`); the wording is the `MESSAGES` map there, one per error code. The message renders in `WorkloadForm`'s `#form-error` (`tabIndex={-1}`), and `Calculator` moves focus to it. Catch the call: a Server Function that throws inside a transition goes to the nearest error boundary instead.
- Nothing is written to `workload:v1` before it has been read: `Calculator` keeps the form `inert` and ignores changes until the saved draft is loaded, or a fast edit would overwrite it.
- Saving is per line (`forSave` in `saved.ts`): a line valid on its own is saved as it is; an invalid line (only possible as an emptied token field, which is `NaN` in the draft) keeps its last saved version, or an empty line with the same id. One bad field never blocks saving the other lines.
- Whole-number fields round and clamp on input (`wholeNumber` in `draft.ts`, bounds from `LIMITS` in `schema/workload.ts`), so the draft never holds a fraction, a negative, or an over-limit value.
- A saved model that is no longer in the catalogue is cleared on load (`clearUnknownModels`), so the user chooses again instead of carrying an unknown ID.
- Theme colours are the names in `app/globals.css` `@theme`; no raw hex in components.
- `report/` has no `"use client"` and must keep none: it imports `@/engine` and `@/data` directly, which is fine only on the server. Interactivity is native `<details>`; the chart is static SVG.
- The waterfall is drawn twice (`Waterfall.tsx`): upright bars in a container of 40rem or more, a sideways chart below that so names and values get a full row at 375 px. A change to one usually needs the other; the hidden one is `display:none`, so screen readers get one. With no lever saving, the chart is replaced by one sentence and the table stays.
- The verdict and the honest block both read `standing()` in `view.ts`: an A under $50/month is "efficient", an A at $50 or more is "nearly", any other efficient letter is "small-stakes", the rest "savings". Change the state there, not in either component. A cut that rounds to 0% while money is left reads "under 1%". The Meterline copy reads `meterlineCase()`: prominence comes from the engine flag; "the lever left is committed capacity" only when the state is efficient or nearly and savings are at most `PROMINENT_SAVINGS_ABOVE`, so it never sits under a verdict that says there is plenty to fix.
- A line has two note lists: `notes` (about this line) render as Cautions; `priceNotes` (the models' own pricing notes, deduplicated by the engine) render inside "See the math". Never show `priceNotes` as cautions.
- Source links show only the host; the path is in an `sr-only` span so links to one host stay distinguishable.
- Task, quality, and tier wording lives only in `src/schema/labels.ts`; the engine, the form, and the report import it. Tier letters never reach the page (the grade uses letters).
- `headline()` picks the lead figure: annual savings (accent) from `EFFICIENT_BELOW` a month, today's spend (ink) below it.
- Money is in the text face with tabular digits everywhere (mono commas read as gaps); mono stays for the math trail's values, dates, the score, and percentages.
- `formatUsd` shows a real amount under a cent as "<$0.01" and only floating-point dust (under $0.000001) as "$0"; a saving of exactly nothing is "—" through `Money saving`.
- The lever gauges sit in the chart card above the chart, and are left out with the chart when no lever saves anything.
- Math-trail input names come from `inputs.ts` (`INPUT_LABELS`, with a spaced-words fallback; a test fails if the engine emits a field without a label). `splitInputs()` shows a line's constants once, found from the data; keep "no value lost, none shown twice" true if you change it.
- Headline figures size themselves to their own column: each figure is a CSS container and `figureSize()` gives `min(max, Ncqi)` from its length. `EM_PER_CHAR` (0.62) was measured in Chrome for Geist Sans 500 with tabular digits; change it if the face, weight, or tracking changes.
- The upright chart shows from a 40rem container and the sideways one is capped at 360 px, so 13-unit chart text stays between 11 and 16 px. Change `W`, `MW`, the 40rem switch, or the cap together.
- Formulas are shown once per report (`HowPriced`, from `formulas()`); a line's math trail has only inputs, sources, and dates.
- Math-input row styles sit on the table (`[&_th]:…`), not on each row: a ten-line report has over a thousand rows, and every class string is repeated in the page payload.
- Client files import from `intake/` only `shared.ts` (types, messages, `readIntakeResponse`); anything else would ship the prompt or server code to the browser.
- AI-filled lines go through `mergeLines` (`merge.ts`): they replace an untouched form (one line equal to `emptyLine("")` in every field but `id`, `inferred` included) and otherwise follow the visitor's lines up to 10; unknown models are cleared. Nothing is calculated until the visitor presses Calculate.
- `DescribeBox` calls the latest `onFill` (kept in a ref): the answer can take ten seconds, and the visitor may edit the form meanwhile.
- Unconfirmed values (table defaults and values the AI helper assumed, i.e. everything in `inferred`) show a small dot (`Unconfirmed` in `Field.tsx`: the dot plus sr-only "please check"), and each line card says "N values to check, marked •". Every field of a line has a mark, so N is `line.inferred.length`; editing a field removes it.
- `DescribeBox` announces failures through a live `<output>` whose text node is re-keyed on every attempt (a repeat is announced again), and a success by moving focus to a plain `<p tabIndex={-1}>` (not a live region, so it is read once).

## Last updated
2026-12-21
