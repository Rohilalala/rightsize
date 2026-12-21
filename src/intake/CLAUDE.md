# intake

## Purpose
Turns a language model's reading of a visitor's workload description into draft form lines. `schema.ts` validates the model's output, `prompt.ts` builds the system prompt from the catalogue, `normalize.ts` fills gaps from `TOKEN_DEFAULTS` and lists every unconfirmed value in `inferred`, and `grounding.ts` checks the model's numbers against the visitor's text. `call.ts` makes the one model call, `respond.ts` holds the endpoint's decisions (route: `app/api/intake/route.ts`), and `shared.ts` is the browser-safe contract (failure reasons, messages, `MAX_DESCRIPTION`).

## Run / test
- `npx vitest run src/intake` — all intake tests (no network; `call.test.ts` replaces global `fetch` with a stand-in gateway)
- `npm test` — all tests
- `AI_GATEWAY_API_KEY=… INTAKE_EVAL_MODELS=provider/a,provider/b npm run eval:intake` — real calls: every sample in `scripts/intake-samples.json` through each model; prints pass/fail, latency and tokens; stops at a budget error. Costs money; never in CI.

## Debug
- `no_workload` means the model returned zero lines; `invalid_output` means the output failed `intakeOutputSchema` anywhere (one out-of-range number in one line rejects the whole result).
- `fixtures/*.json` are model outputs as if recorded; `fixtures/descriptions.json` holds the description each one was read from, keyed by fixture name. `support-bot.json` must equal the first worked example in the prompt; a test in `prompt.test.ts` checks this.
- A stated number unexpectedly shows "please check": a token count must be written in the description (`isStated`: the number, or the midpoint of a written range); a volume may also come from the arithmetic in `isGrounded`. Try `numbersIn(description)` first: digits glued to a name ("GPT-4", "Qwen3.5") are skipped on purpose.
- `curl -X POST localhost:3000/api/intake -d '{"description":"…"}'` answers `disabled` unless `INTAKE_MODEL` and `AI_GATEWAY_API_KEY` are both set (whitespace-only counts as unset) and `INTAKE_ENABLED` is not "false". A body over 16 KB (`MAX_BODY_BYTES` in the route, declared or not) answers `too_long` (413) before it is parsed or counted against the visitor's limit. With both set and Upstash unset, every call is `rate_limited` (the limiter fails closed) and the server logs "Rate limiting is not configured…" once. `budget_reached` with HTTP 429 is the app's own daily total (`intake_all`), and with HTTP 200 the gateway key's budget (402 from the gateway); `Rate limit check failed intake_all …` in the log means that limiter failed rather than refused.
- The server logs "Intake call failed <reason>" and nothing else about a failure: provider error text can quote the request. To see the real error, run the eval or call `runIntake` in a scratch test.

## Cost bound (the $5/day rule)
- Per call: input at most the system prompt plus 2,000 characters; output at most `MAX_OUTPUT_TOKENS` (1,500); one attempt (`maxRetries: 0`); ten seconds (`TIMEOUT_MS` in `respond.ts`).
- Per visitor: 5 calls a minute and 20 a day (`server/ratelimit.ts`, fails closed).
- Every visitor together: 400 calls a day (`intake_all` in `server/ratelimit.ts`, fails closed), checked after the visitor's limit and before the model; a refusal, or that limiter failing, answers `budget_reached` (429). The number assumes at most 20,000 input tokens (`call.test.ts` checks the bytes sent stay under 20,000) and 1,500 output tokens a call, so $4 a day needs a model whose 0.02 × input $/M + 0.0015 × output $/M is $0.01 or less. `INTAKE_MODEL` is not chosen yet: when it is, redo that sum with its prices and lower 400 if needed (the comment at `intake_all`).
- Overall: the gateway key has a hard daily budget of $4, set when the key is created and enforced by the gateway before a request starts, so the $5/day ceiling holds even if every other guard failed. A spent budget is expected as HTTP 402 and shown as `budget_reached`; the installed SDK docs do not document that status, so confirm it once with a real key.

## Landmines
- `call.ts` is the only source file that imports `ai` (`call.test.ts` imports the SDK's error classes to build real instances). Its key is passed explicitly: with `AI_GATEWAY_API_KEY` unset the SDK falls back to the Vercel OIDC token, which the key's budget does not cover. `runIntake` throws before any request if the key or `INTAKE_MODEL` is missing.
- AI SDK 7: the system prompt goes in `instructions` (`system` is deprecated); the description goes only in `messages` as the user's turn (`allowSystemInMessages` stays off).
- Retries must stay off: with `maxRetries: 0` the SDK throws the provider's error as it is (`@ai-sdk/provider-utils` `retry-with-exponential-backoff.ts`); with retries on, a 402 or 500 would come back wrapped in `RetryError` after up to three paid attempts.
- `classifyIntakeError` reads HTTP status from `statusCode` (every `GatewayError` subclass and `APICallError` carry it): 402 is `budget_reached`; 408 and 504 are `timeout`. `generateText` replaces a 401 `GatewayAuthenticationError` with an error that has no `statusCode` (`ai/src/prompt/wrap-gateway-error.ts`); it still classifies as `gateway_error`.
- `respond.ts` races the call against its own timer, so a call that ignores the abort signal still ends at ten seconds.
- The route reads the body itself with a byte cap (`readJson`); never go back to `request.json()`, which buffers an endless body (`route.test.ts` streams one).
- `route.test.ts` mocks only `callIntake`, `checkLimit` and `checkIntakeAll` (keeping `clientIp` and the classifier real; one test runs the real `checkIntakeAll` with Upstash unset): it fails if the limiter kind stops being "intake", the daily total is not checked between the visitor's limit and the model, it stops failing closed, or the key/model checks change.
- The prompt grows with the catalogue. `call.test.ts` fails once the system prompt, the output schema and a 2,000-character description pass 20,000 UTF-8 bytes (19,536 on 2026-12-21); then re-derive the `intake_all` size before raising that bound.
- The browser may import only `shared.ts` from this folder; `npm run build` then grep `.next/static` for prompt text ("Never guess a number") to check nothing else leaked.
- The model never supplies a number it would have to invent: unknown counts come back null and `normalize` fills them from the table. `requestsPerMonth` is never filled: a null stays null for the user to enter, and a number that rests on an assumption (`volumeAssumed`: a conversion, a range, a product, an unclear period, or chats) is kept but listed in `inferred`.
- `normalize(raw, modelIds, description)`: a number the model returned that cannot be traced to the description is kept but listed in `inferred`. Token counts use `isStated` (written as a number or a range such as "2k to 4k" or "between 1,000 and 2,000"), because the prompt allows no arithmetic for them. `requestsPerMonth` uses the looser `isGrounded` (× 30, × 30 ÷ 7, ÷ 12, midpoints, products of two or three numbers, optionally × 30), so a made-up volume can match by chance; only the first 60 numbers count there (it is O(n³)). English magnitude words only; a bare "b" is not billion ("9B" is a parameter count).
- `inferred` is always in `lineSchema` field order; a test checks every result.
- Model IDs match the catalogue case-insensitively and the catalogue's exact ID is stored.
- `buildPrompt([])` throws: the examples need at least one catalogue model.
- Labels: the schema accepts up to 300 characters and `normalize` trims and cuts them to `LIMITS.label` UTF-16 units without splitting a code point (an emoji), so one long name never rejects the result. Any other out-of-range value still rejects everything.
- No network in tests, and no `ai` import outside `call.ts`.
- Never type a model ID in `prompt.ts`; the examples take IDs from the catalogue passed in, so a catalogue change cannot leave a stale ID in the prompt.
- An unknown model ID becomes null (the user chooses); it never fails the result.
- Zod strips keys the schema does not list, so the model cannot set `id`, `usesBatch`, `usesCaching`, or `inferred`.
- Changing the support-bot example means re-recording `fixtures/support-bot.json`, and the reverse.

## Last updated
2026-12-21
