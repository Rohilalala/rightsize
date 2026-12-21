# scripts

## Purpose
Build-time scripts. `gen-docs.ts` turns the engine data into the root documents `PRICING_SOURCES.md` and `MODEL_TIERS.md`, so they cannot disagree with the code.

## Run / test
- `npm run gen:docs` — regenerate both files (runs `gen-docs.test.ts` with `-u`)
- `npx vitest run scripts` — check the committed files still match the data

## Debug
- `npm test` fails with a diff on `PRICING_SOURCES.md` or `MODEL_TIERS.md`: the data or the template changed. Run `npm run gen:docs`, read the diff, commit both files.
- A `{{NAME}}` placeholder survives into `MODEL_TIERS.md`: the template names a key `modelTiersMd` does not fill.

## Landmines
- Never edit the two generated files by hand; edit `src/data/` or `scripts/templates/model-tiers.md`.
- A plain `vitest run` outside CI writes a missing snapshot file instead of failing (CI fails). Deleting a generated file to "reset" it hides drift.
- The template prose states facts taken from the data (the two small Mistral models are not recommended anywhere, no small model has a RAG tier, agentic routing is 0%). Re-read it whenever tiers or routing shares change.
- The date tier sources were read is `TIERS_CHECKED_ON` in `src/data/tiers.ts`, separate from the price snapshot ID. Update it whenever the tiers are re-read.

## Last updated
2026-12-21
