# components/reactbits

## Purpose
Two React Bits micro components, copied from the registry (TS + plain CSS variant) on 2026-12-21: `ContextMeter` (the context-window meter on each workload line) and `ActivityRibbon` (the report's monthly-cost chart). Vendor code: the app wraps them, it does not edit them.

## Run / test
- `npm run typecheck` covers them; Biome does not (excluded in `biome.json`, see Landmines).
- Look at them in `npm run dev`: the ribbon on any report, the meter on a workload line whose model has a known context window.

## Debug
- The meter or ribbon renders light colours: the root has lost `color-scheme: dark` (`app/globals.css`). Both stylesheets use `light-dark()`.
- A meter on the home page loads `motion` only when it first renders (`form/LineEditor.tsx` imports it with `next/dynamic`); if `motion` shows up in `/`'s initial scripts, something imported `ContextMeter` statically.

## Landmines
- Keep the four files byte-identical to the registry below their three-line header comment (source URL and date). Edits made so far: none; TypeScript strict compiles them as published. To update, fetch `https://reactbits.dev/r/ContextMeter-TS-CSS.json` / `https://reactbits.dev/r/ActivityRibbon-TS-CSS.json` again and replace the files whole.
- The folder is excluded from Biome (`biome.json` `files.includes`): its formatter would rewrite the files and its linter flags rules the vendor code does not follow (array-index keys, hook dependencies, a few a11y rules). Do not reformat them.
- Licence: `LICENSE.md` (MIT + Commons Clause, David Haz). Use inside an application is allowed, commercial included; the notice must stay with the copies; the components must not be sold, sublicensed or redistributed on their own. Keep `LICENSE.md` here.
- Neither component may be used anywhere but `report/CostRibbon.tsx` and `form/LineEditor.tsx`. Pass the ribbon plain data only: its wrapper is the one `"use client"` file in `report/` and imports nothing from `engine/`, `data/`, `schema/` or `server/` (`app/r/[id]/client-imports.test.ts`).
- Their rows and the meter's toggle are smaller than the app's 44 px targets by design; the end-to-end size test exempts elements inside `.context-meter` and `.activity-ribbon` (`e2e/fixtures.ts`, `VENDOR`).
- The meter's closed list is `inert` and `aria-hidden`: checks for a stuck `inert` form skip elements inside the two vendor roots.

## Last updated
2026-12-21
