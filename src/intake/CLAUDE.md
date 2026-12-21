# intake

## Purpose
Turns a language model's reading of a visitor's workload description into draft form lines. `schema.ts` validates the model's output, `prompt.ts` builds the system prompt from the catalogue, `normalize.ts` fills gaps from `TOKEN_DEFAULTS` and lists every unconfirmed value in `inferred`, and `grounding.ts` checks the model's numbers against the visitor's text.

## Run / test
- `npx vitest run src/intake` — schema, prompt, normalize and grounding tests (no network)
- `npm test` — all tests

## Debug
- `no_workload` means the model returned zero lines; `invalid_output` means the output failed `intakeOutputSchema` anywhere (one out-of-range number in one line rejects the whole result).
- `fixtures/*.json` are model outputs as if recorded; `fixtures/descriptions.json` holds the description each one was read from, keyed by fixture name. `support-bot.json` must equal the first worked example in the prompt; a test in `prompt.test.ts` checks this.
- A stated number unexpectedly shows "please check": `isGrounded(value, description)` found no way to trace it (see the candidate list in `grounding.ts`). Try `numbersIn(description)` first.

## Landmines
- The model never supplies a number it would have to invent: unknown counts come back null and `normalize` fills them from the table. `requestsPerMonth` is never filled: a null stays null for the user to enter, and a number that rests on an assumption (`volumeAssumed`: a conversion, a range, a product, an unclear period, or chats) is kept but listed in `inferred`.
- `normalize(raw, modelIds, description)`: every number the model returned (`requestsPerMonth`, `inputTokens`, `outputTokens`) that `isGrounded` cannot trace to the description is kept but listed in `inferred`. Grounding is deliberately loose: a made-up number that matches by chance passes, English magnitude words only, no units, and only the first 60 numbers in the text count (the check is O(n³)).
- Model IDs match the catalogue case-insensitively and the catalogue's exact ID is stored.
- `buildPrompt([])` throws: the examples need at least one catalogue model.
- Labels: the schema accepts up to 300 characters and `normalize` trims and cuts them to `LIMITS.label` UTF-16 units without splitting a code point (an emoji), so one long name never rejects the result. Any other out-of-range value still rejects everything.
- No network and no `ai` import here; the only AI call is `call.ts`.
- Never type a model ID in `prompt.ts`; the examples take IDs from the catalogue passed in, so a catalogue change cannot leave a stale ID in the prompt.
- An unknown model ID becomes null (the user chooses); it never fails the result.
- Zod strips keys the schema does not list, so the model cannot set `id`, `usesBatch`, `usesCaching`, or `inferred`.
- Changing the support-bot example means re-recording `fixtures/support-bot.json`, and the reverse.

## Last updated
2026-12-21
