# scripts

## Purpose
Build-time scripts. `gen-docs.ts` turns the engine data and the intake code into the root documents `PRICING_SOURCES.md`, `MODEL_TIERS.md` and `PROMPTS.md`, so they cannot disagree with the code. `eval-intake.test.ts` runs `intake-samples.json` against real models to choose `INTAKE_MODEL`.

## Run / test
- `npm run gen:docs` — regenerate all three files (runs `gen-docs.test.ts` with `-u`)
- `npx vitest run scripts` — check the committed files still match the data, and that the intake samples parse
- `OPENAI_API_KEY=… INTAKE_EVAL_CONFIRM=yes npm run eval:intake` (models: `INTAKE_EVAL_MODELS`, comma-separated, default the `INTAKE_MODEL` in `.env.example`; or `AI_GATEWAY_API_KEY=…` with gateway IDs) — real model calls, one table per model with pass/fail, tokens, cost at snapshot prices and latency, then the total cost (spends the key's balance or budget). Before any call it prints one line (models, samples, worst-case cost) and stops unless `INTAKE_EVAL_CONFIRM=yes`, every model has a snapshot price and the worst case is within $0.25 (`MAX_RUN_COST`). Without the variable it only prints the plan.

## Debug
- `npm test` fails with a diff on `PRICING_SOURCES.md`, `MODEL_TIERS.md` or `PROMPTS.md`: the data, the prompt, the schema or a template changed. Run `npm run gen:docs`, read the diff, commit the changed files.
- A `{{NAME}}` placeholder survives into `MODEL_TIERS.md` or `PROMPTS.md`: the template names a key `modelTiersMd` or `promptsMd` does not fill.
- A generated file is missing: the snapshot test fails rather than recreating it. Restore it from git, or create it empty and run `npm run gen:docs`.

## Landmines
- The eval part of `eval-intake.test.ts` is skipped unless `RUN_INTAKE_EVAL=1` (set only by `npm run eval:intake`), so `npm test` and CI never call a model. Vitest does not read `.env.local`; pass the key on the command line. With both keys set the OpenAI key is used, as in the app.
- The cost guard prices a gateway ID by the part after the slash; a gateway name that differs from the snapshot's ID (dots against dashes) is refused as unpriced.
- The confirmation is an environment variable because Vitest rejects unknown options (`--yes` fails with `CACError: Unknown option`). `planEval` decides the run; its tests cover the default model, the refusals and the confirmation.
- Sample expectations are loose on purpose: each `checks` entry must match a different returned line, in any order, and a property left out is not checked.
- Never edit the three generated files by hand; edit `src/data/`, `src/intake/` or `scripts/templates/`.
- `toMatchFileSnapshot` alone would write a missing file and pass outside CI; the tests check that both files exist first, so keep that check.
- The template prose states facts taken from the data (the two small Mistral models are not recommended anywhere, no small model has a RAG tier, agentic routing is 0%). Re-read it whenever tiers or routing shares change.
- The date tier sources were read is `TIERS_CHECKED_ON` in `src/data/tiers.ts`, separate from the price snapshot ID. Update it whenever the tiers are re-read.

## Last updated
2026-12-22
