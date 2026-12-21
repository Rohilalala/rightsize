# intake

## Purpose
Turns a language model's reading of a plain-English workload description into draft form lines. `schema.ts` validates the model's output, `prompt.ts` builds the system prompt from the catalogue, and `normalize.ts` fills gaps from `TOKEN_DEFAULTS` and lists every unstated value in `inferred`.

## Run / test
- `npx vitest run src/intake` — schema, prompt, and normalize tests (no network)
- `npm test` — all tests

## Debug
- `no_workload` means the model returned zero lines; `invalid_output` means the output failed `intakeOutputSchema` anywhere (one out-of-range number in one line rejects the whole result).
- `fixtures/*.json` are model outputs as if recorded. `support-bot.json` must equal the first worked example in the prompt; a test in `prompt.test.ts` checks this.

## Landmines
- The model never supplies a number it would have to invent: unknown counts come back null and `normalize` fills them from the table. `requestsPerMonth` is never filled: a null stays null for the user to enter, and a number that rests on an assumed period or unit (`volumeAssumed`, e.g. chats or "a nightly job that tags 200k") is kept but listed in `inferred`.
- Labels: the schema accepts up to 300 characters and `normalize` trims and cuts them to `LIMITS.label`, so one long name never rejects the result. Any other out-of-range value still rejects everything.
- No network and no `ai` import here; the only AI call is `call.ts`.
- Never type a model ID in `prompt.ts`; the examples take IDs from the catalogue passed in, so a catalogue change cannot leave a stale ID in the prompt.
- An unknown model ID becomes null (the user chooses); it never fails the result.
- Zod strips keys the schema does not list, so the model cannot set `id`, `usesBatch`, `usesCaching`, or `inferred`.
- Changing the support-bot example means re-recording `fixtures/support-bot.json`, and the reverse.

## Last updated
2026-12-21
