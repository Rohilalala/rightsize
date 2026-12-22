# Prompts

Rightsize uses a language model in one place: turning a plain-English description into workload lines for the form. The model never sees a price and never calculates or recommends anything. This file holds the full prompt and output schema, why they are written this way, and what did not work.

`npm run gen:docs` writes this file from `scripts/templates/prompts.md` (this prose), `src/intake/prompt.ts` (the prompt) and `src/intake/schema.ts` (the schema). A test fails if they disagree, so the prompt below is the one the app sends.

## The call

| Setting | Value | Why |
| --- | --- | --- |
| Model | `{{MODEL}}` | The smallest current OpenAI model. It passes all {{SAMPLE_COUNT}} test descriptions, so a dearer model would buy nothing. |
| Temperature | 0, reasoning off | The task is reading, not thinking. Reasoning tokens would share the output cap and the ten seconds. |
| Output | Strict JSON schema | Checked by the provider, then by the SDK, then by our own code. |
| Output cap | {{MAX_OUTPUT_TOKENS}} tokens | Room for ten workload lines. |
| Input cap | 2,000 characters from the visitor | With the prompt and schema, under {{MAX_INPUT_TOKENS}} tokens in all. A test measures it. |
| Retries | None | A retry doubles the cost and outlasts the timeout. The manual form is the fallback. |
| Timeout | 10 seconds | After that the visitor is sent to the form. |
| Storage | `store: false` | OpenAI keeps no copy for the app. Its abuse-monitoring logs still apply. |

The reasoning and storage settings belong to the direct OpenAI path, the one in use. The optional gateway path sends neither.

The visitor's text is sent as the user message and never pasted into the instructions.

## Why it is written this way

**The model reads; code fills the gaps.** Every field can be null, except two yes/no flags, and null means "the text did not say". The model returns no typical values. `src/intake/normalize.ts` fills missing token counts, task and quality from a fixed table and marks each one for the visitor to check. A missing volume or model stays empty, because a wrong one changes the whole bill.

**It says when a number rests on an assumption.** `volumeAssumed` is true for a daily rate turned into a month, a range, a product of two figures, or a unit such as "chats" that can take several requests. The form shows those numbers with a mark.

**Asking is not enough, so code checks.** "Never guess a number" is a request to the model, not a guarantee. `src/intake/grounding.ts` looks for every number the model returned in the visitor's own text: as written, as a stated range, or, for volumes only, through the arithmetic the prompt allows. A number it cannot trace is kept and marked. The same goes for a model name the visitor never wrote.

**The model list is built from the price data.** The prompt takes its {{MODEL_COUNT}} model IDs from the same file the calculator uses, so it cannot name a model we have no price for. An ID that is not in the list becomes null.

**The examples are the hard cases.** The first is the brief's own sentence. The second has a range, a daily rate and "a few thousand". The third multiplies people by requests. A test checks that each example's answer passes the schema.

**Instructions inside the description are data.** The prompt says so, but the real protection is what the answer can do: it can only fill form fields, each checked against limits, and the visitor sees them before anything is calculated.

## What I tried that did not work

1. **Reading "a nightly job that tags 200k tickets" as 200k a month, without comment.** That sentence is in the brief. It could mean 200k each night, which is 6 million a month. The first version took the monthly reading and showed it as if the visitor had said so. I added `volumeAssumed`, so the number is kept as written and marked.
2. **Counting users as requests.** "40k users a month" came through as 40,000 requests under an early rule that treated users like chats. A user count alone now gives null, unless the text also says how many requests each one makes.
3. **Trusting "do not guess".** A review pointed out that nothing checked it. That led to the tracing step above.
4. **Fixing the nightly case too well.** In the first run on the real model, 15 of 17 descriptions passed. One failure was "we tag 200k tickets every night", which is not ambiguous at all, yet came back as 200k a month on every run. The model had copied the lesson from the example about "a nightly job". The prompt now says which words settle it: a, per, each and every tie the number to the day or night.
5. **One long label rejecting everything.** The schema allowed 60 characters for a name, and one long name failed the whole answer. The schema now accepts 300 and code cuts it.
6. **"Split evenly between these models".** With a stray model name left in dictated text, the model produced four lines instead of three and gave each one the wrong volume. The page now writes the number of models and their names into the sentence, and the prompt says such a list names every model.
7. **A slip about once in 250.** The model sometimes wrote `gpt-6.1-terra` for "GPT-6.1 Sol". More prompt text did not seem worth it for a slip this rare, so code compares the answer with the names it reads in the text and corrects or marks it.

## How it is tested

`scripts/intake-samples.json` holds {{SAMPLE_COUNT}} descriptions with the answer each must give: typical ones, dictated ones, ones in other languages, injected instructions, and texts with no workload. `npm run eval:intake` sends them to the real model. It prints the worst-case cost first and stops unless told to go on, and it never runs in CI. On 2026-12-22 all {{SAMPLE_COUNT}} passed. I also ran about 700 random descriptions that day, whose right answers were known because a script wrote them; the last 240 were all read correctly. The whole day cost at most $0.55.

`npm test` covers everything around the call without a network: bad JSON, unknown models, numbers out of range, timeouts, a spent balance and a refused rate limit.

## Output schema

```json
{{SCHEMA}}
```

## Full system prompt

````text
{{PROMPT}}
````
