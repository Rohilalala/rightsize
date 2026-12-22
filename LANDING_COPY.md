# Landing copy

The copy on Rightsize's home page (`/`), with the reasoning behind it.

**Reader:** an engineering lead or founder who pays the company's LLM API bill. They arrive cold from a tweet, a newsletter, Hacker News, or someone's shared report. They have seen savings calculators before and expect this one to inflate the number to sell them something.

**Tone:** plain words, no exclamation marks, no promised percentages. Numbers appear only where the product produces them. The page leads with what the reader can check, not with how much they will save.

**How this file is kept true:** every word the page shows, its metadata included, lives in `src/app/landing.ts`, and the page has no text of its own. `src/app/landing.test.ts` checks that every string in `landing.ts` appears in this file word for word (this file also holds reasoning the page does not show); that the rendered page has no text node outside `landing.ts` other than the three step numbers (the form, which has its own tests, is left out; attribute text such as `aria-label` is not checked, and the copy around the form has none) and shows every `landing.ts` string except the tab title, the site name and the footer's link addresses, the headline and subheadline included; that the page's metadata comes from `landing.ts`; that the Mocked tag, its note and each "(mocked)" attribution render; that the headline is at most 10 words and the subheadline at most 25; and that the FAQ has five questions, including the two the brief requires.

## Hero headline

Grade your LLM bill. Then check our math.

(8 words; limit 10)

## Subheadline

See what your workload costs today, what cheaper models and discounts would save, and the source for every price. Already efficient? The report says so.

(25 words; limit 25)

## Prompt box and primary CTA

The first thing on the page is a box to write in, as in a chat app. Its button is the primary CTA.

- Button: **Grade my LLM bill** (while waiting: Reading…)
- Text box name: Describe your workload in your own words
- Placeholder: What do you use an LLM for, on which model, and how many requests a month?
- Under the box: "Try an example" with the live demo's five workloads, then: Free. No sign-up, no API key.
- The way round it: Fill in the form yourself

The button sends the text once to an AI model, which fills in the form below. The visitor checks it there and presses **Calculate**.

**The checklist.** As the visitor types, a list (named "What your description covers") lights up what the text already says and leaves the rest as buttons. It is plain pattern matching in the browser: Checked in your browser as you type, without AI. Pressing a part shows the answers the calculator can use, so nobody has to guess what "quality" means; picking one writes its sentence into the text, once. A part mentioned in a way we cannot use (a model without its version, a quality given as "medium" or "max") asks: which one?

Under the answers: Not sure? Skip it. We fill in a usual value and mark it for you to check. Sizes show "About ___ tokens" for the task. Parts with a number also offer: Type an exact number. The panel's button: Close.

- **Model.** Which model do you run today? Every general text model these providers list a price for. Not here? Pick the closest one.
  - The models in the price list, by provider, then family ("Sol", "Opus"), then version, each with its price: "The model is ___." Under them: Prices are for 1M tokens in / out, before discounts.
- **Requests.** About how many requests a month?
  - About 1,000: "About 1,000 requests a month."
  - About 10,000: "About 10,000 requests a month."
  - About 100,000: "About 100,000 requests a month."
  - About 1,000,000: "About 1,000,000 requests a month."
  - An exact number: "It handles ___ requests a month."
- **Provider.** Who do you buy it from?
  - The providers in the price list: "The provider is ___."
- **Task.** What does it mostly do?
  - Chat (Support bots, assistants): "It is a chat with people."
  - Classification or extraction (Tagging, sorting, pulling out fields): "It classifies or extracts data."
  - Summarisation (Calls, documents, threads): "It summarises text."
  - Code generation (Writing or reviewing code): "It writes and reviews code."
  - RAG or Q&A (Answers from your own documents): "It answers questions from our documents."
  - Agentic or multi-step (Several steps, using tools): "It does multi-step work with tools."
- **Prompt size.** How long is a typical prompt? Count everything you send: instructions, context and the question. 750 words is about 1,000 tokens.
  - Short: "It uses short prompts."
  - Medium: "It uses medium-length prompts."
  - Long: "It uses long prompts."
  - An exact number: "The average prompt is ___ tokens."
- **Answer size.** How long is a typical answer?
  - Short: "It gives short answers."
  - Medium: "It gives medium-length answers."
  - Long: "It gives long answers."
  - An exact number: "The average answer is ___ tokens."
- **Quality.** Which models would you accept for this work? This is not reasoning effort. Low, medium and high are settings of one model.
  - Must stay frontier (Only top-rated models): "It needs the best model available."
  - Good enough is fine (Top-rated or strong models): "A strong model below the very best is good enough."
  - Cheapest that works (Anything rated adequate or better): "The cheapest model that does the job is fine."
- **Repeated text.** Does the same long text go with every request?
  - Yes (Long instructions, examples or a document): "The same long instructions go with every request."
  - No (Each prompt is different): "Nothing long repeats between requests."
- **Can wait.** Could the answers wait up to a day?
  - Yes (Batch prices can apply): "It can wait overnight."
  - No (Someone is waiting for each one): "Someone waits for each answer."

One line sums it up:

- Empty: Start with what it does, the model and the monthly requests.
- Model or requests missing: "Still needed: model and requests" (or the one that is missing)
- Both there: Enough to grade. Add more for a closer number.
- All nine there: Everything is here.
- Under it, when a name could be several models or none of ours: "Model names to check: GPT 6.2"

**Follow-up questions.** When something is missing, pressing the button opens a short chat in the box. It is not an AI: the questions are this fixed list, and a reply is read in the browser as an answer to the question on screen or turned away. The description goes to the AI helper once, at the end.

- It opens with what it understood: "Got it so far: GPT-6.3 Astra, 5,000 a month." Then "One thing to clear up." or "___ things to clear up. You can skip any of them."
- Nothing recognised: We can only work out what an LLM workload costs, and we could not see one in that. Let's start with the basics. If you wrote in another language, send it as it is.
- More than one job described: You described more than one job. These answers count for all of them; you can change each one in the form. (and in the text: "The rest applies to all of them.")
- How far along: "___ to go". Reply box: Type your answer. Button: Send.
- After an answer: "Noted. Requests: 40k a month." After a reply that is not one: We could not read that as an answer. Then the question's own hint, below. After a question, or a reply of more than eight words, also: We can only talk about your LLM workload here.
- After skipping: Fine. You can add it in the form. (model and requests) or Fine. We will fill in a usual value and mark it for you to check.
- At the end: That is everything. Reading it now…
- Always there: Edit my description, Skip this one, and Grade it now (or Send it as it is while the model or the requests are missing). After a failure: Try again.

Why each question is asked, what it says when the part was unclear, and its hint:

- **Model.** It sets today's price, and what counts as cheaper. You named a model without saying which version. Hint: Type a model from our price list, such as Claude Sonnet 5.6, or pick one.
- **A name that could be several models** ("GPT 6.2", "Opus"): You wrote "___". Which one is it? The versions have different prices. Hint: Type its name and version, or pick one. Capitals, spacing, order and common misspellings are read as they are, so "gpt 6.2 soul" is not asked about.
- **A name we have no price for** ("Llama 3.1 70B"): the same question, then: We do not have a price for it. Pick the closest one.
- **A model that no longer answers:** "___ was shut down on" and the date, then: Which model do you run now? "The provider suggests" and the model on its deprecations page.
- **Several models, one number of requests:** You named ___ models and one number of requests. How do they share it? Each model is priced on its own requests. Hint: Say evenly, or that each one gets that many.
  - Evenly (The number is the total): "The requests are split evenly between these ___" and the models, counted and listed: "3 models: GPT-5.5, GPT-6.2 Sol and Claude Opus 4.8."
  - Each gets that many (The number is per model): "That many requests go to each of these ___" and the same list.
- **Requests.** This turns a price into a bill. A rate per hour, minute or second needs the hours you run it. Hint: Type a number, such as 40k a month.
- **Provider.** Prices and discounts differ by provider. Hint: Type a provider, such as OpenAI.
- **Task.** A model can be strong at one kind of work and weak at another. Hint: Say what it does, such as summarising calls.
- **Prompt size.** Every request pays for its whole prompt. Hint: Type a number of tokens, or say short, medium or long.
- **Answer size.** Answer tokens cost more than prompt tokens. Hint: Type a number of tokens, or say short, medium or long.
- **Quality.** It decides which cheaper models we may suggest. You mentioned a setting such as medium, high or max. Hint: Say the best, good enough, or the cheapest.
- **Repeated text.** Repeated text can be cached at a lower price. Hint: Answer yes or no.
- **Can wait.** Work that can wait can use batch prices, often half. Hint: Answer yes or no.

## Live demo

Under the hero, five sample workloads follow each other. Each is priced by the engine when the site is built, so no figure in it is typed by hand; `src/app/demo.test.ts` checks that each sentence states the workload that is priced.

- We run a support bot on Claude Sonnet 4.6, about 80,000 requests a month, with a long shared system prompt.
- We run a call summariser on GPT-5.4, about 20,000 requests a month, and most of it can wait overnight.
- We run a ticket tagger on GPT-6 Luna, about 200,000 requests a month, with medium-length prompts.
- We run a docs Q&A bot on Claude Sonnet 5.5, about 40,000 requests a month, with a long shared system prompt.
- We run a code reviewer on GPT-6.2 Sol, about 12,000 requests a month, with medium-length prompts.

Around it: Today, Could be and Saved a year, with "/month" after the monthly figures and "/ 100" after the score; the bill's parts, Still paid, Model switch, Routing, Caching and Batch; the caption "Sample workloads, priced by the same engine as your report."; and controls named "Sample 1: support bot" and so on, "Pause the samples" and "Play the samples".

## Workload step

The form sits in one card, the second of three steps (the box is the first; the report is the third, reached by **Calculate**). Above the form's rows:

- Step label: Step 2 of 3
- Heading: Check the details
- Help line: One row per model you call. The box above fills these in, or you can. Check the values marked •, then press Calculate.

The rows themselves (one row per workload, the add control) use the form's own words, which live with the form, not here.

## How it works

Section heading: How it works

1. **Describe your workload.** Write it in plain English and an AI model fills in the form for you to check. Or fill it in yourself: the model, requests a month, average tokens in and out, the task, and the quality you need.
2. **Get a grade.** The score is what your bill could be as a share of what it is now, so 100 means nothing to cut. 90 or more is an A; under 35 is an F.
3. **Check the math.** Each line shows what a model switch, routing, caching and batch would save. Open it for the inputs used and the price pages, with the date they were read.

## Social proof (mocked)

**MOCKED.** Rightsize had no users when this was written (2026-12-21). The quotes below are invented placeholders that show where real quotes would go; they are not customers. There are no logos, user counts or company names.

On the page: the section heading is "Testimonials", with a tag beside it that reads "Mocked"; the note under it reads "These are placeholders, not quotes from real customers."; and each attribution ends in "(mocked)".

> “It gave our support bot an A and said nothing needed changing. That is why I believed the rest of the report.”
>
> Engineering lead, Series A startup (mocked)

> “Our code-generation feature ran on the flagship model. The report named a cheaper one that clears our quality bar and linked the coding leaderboard behind that call.”
>
> Founder, seed-stage startup (mocked)

Each mocked quote describes something the product really does. An efficient setup is told so. For code generation, every recommendable tier placement in `src/data/tiers.ts` cites the Arena WebDev leaderboard, and a recommended switch links its tier's source, so the second quote names a task whose evidence is a task-specific leaderboard, not a judgment call.

## FAQ

Section heading: Questions

Two questions are the brief's. The other three are what this reader asks next: what the catch is in a free tool, whether it needs access to their account or prompts, and whether it covers the models they use.

### Is my data stored?

Yes: your report is saved so its link keeps working, and anyone with the link can open it. Your email and company are kept in a separate private table and never appear on it.

The form saves itself in your browser's local storage, so a reload keeps your work. Nothing leaves your browser until you press “Grade my LLM bill” in the box at the top, or Calculate.

Calculate sends the workload to our server, which recalculates it and stores the workload and its result under a random 12-character ID. That ID is your report's link. Anyone with the link sees everything you entered for the workload, labels included, and the results. The report is not listed anywhere, asks search engines not to index it, and has no expiry date or delete button.

“Grade my LLM bill” sends your description once to OpenAI's API, which turns it into form fields. Our server does not save the description, and we ask OpenAI not to store it; OpenAI may still keep it in its abuse-monitoring logs for up to 30 days, or longer if the law requires it or it is needed to protect its services or others from harm.

Your email, and any company, role, monthly spend or call request you add, go to a private table that Meterline reads; the public report never reads it. We try to email you your report's link, through our email provider, Resend. Price-drop requests are stored; nothing sends price-change emails yet. If you ask for a call, you get a link to book it, or the request is saved for a person at Meterline to follow up by email; the tool does not send that itself. To cap emails per address, a hashed form of your address is kept as a rate-limit key in Upstash Redis for up to about two days.

There is no account. To stop abuse, your IP address is the key for rate-limit counters, which expire within about two days.

### How accurate is this?

As accurate as the averages you type in: the math is plain code, and every price links to the provider's own page. Which model is good enough comes from public leaderboards, so test on your own prompts before you switch.

The math is plain code with no AI in it, so the same workload gets the same answer every time.

Every price comes from the provider's own pricing pages and documentation, and the report links each page it used with the date it was read.

Which models are good enough for each task comes from public leaderboards and provider documentation. No current public leaderboard measures classification, summarisation or RAG across these models, so a general-capability index stands in for those three. MODEL_TIERS.md marks every placement that rests on judgment, those included. A leaderboard is not your data: test a recommended model on your own prompts before you switch.

Your token counts are used for every model, though tokenizers and reasoning output differ between models, so a figure can move either way. A prompt past a provider's long-prompt threshold is priced at the higher rate, no other model is recommended for requests that would not fit its context window or published input limit, and if your requests would not fit the model you run today, the form asks you to correct the line.

Where a provider does not publish a number or words a rule two ways, today's setup is priced at the reading that makes today's bill lowest and every alternative at a cautious one (except that a recommendation from your model's provider, at list prices no higher, shares that reading on each point your model leaves open too), so these readings never make today's bill look higher, though an alternative can still cost more than shown. Routing shares are conservative judgments, with none for agentic work. Three more things can still make a saving look too high: every request in a line is assumed to share one cached prefix, a recommendation from your model's provider is assumed to hit the cache inside a batch as often as your model does, and when part of a line is routed away from a model with no published cache lifetime, the saving can be high by up to about 5% of the caching discount today's bill gets on that line. DeepSeek's cheaper off-peak hours are counted only at today's reading; PRICING_SOURCES.md lists every assumption in full.

### It's free. What's the catch?

Rightsize is free because it is how Meterline finds customers. Meterline sells discounted committed LLM capacity and a routing gateway.

Above $1,000 a month of savings, or of committed-capacity discount alone, the report shows Meterline with a “Book a call with Meterline” button that leads to the form under the report. Below that, one line and no button.

The grade and the headline savings never include Meterline. Its discount is a separate line, assumed to be a flat 20% off list price. If your setup is already efficient, the report says so.

### Do I need to share an API key or my prompts?

No. Rightsize never connects to your provider account, and it asks for the length of your prompts in tokens, not their text.

If you use the box at the top, describe the workload rather than pasting real prompts: that text goes to a language model.

### Which providers and models does it cover?

OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight models hosted on Together. You can enter any general text model these providers list a price for, older ones included. Fine-tuned and self-hosted models are not covered, nor are models made for one job, such as speech, images or embeddings.

We have rated 22 of them for quality, from public leaderboards and provider documentation: each provider's current flagship, its smallest current model, and mid-tier models where they exist. The others can be entered as what you run today, but the tool never recommends switching to one. A model that has been shut down has no price; the box says what its provider suggests instead.

## Where each answer comes from

- Storage: local storage keys `workload:v1`, `workload:helped:v1` and `describe:v1`; the `reports` table (workload, result, random 12-character ID) and the private `leads` table (`src/server/db/schema.ts`), which the report page never reads; the report email (`src/server/email.ts`, sent by `src/server/leads.ts` after the lead is stored, within the send limits in `src/server/ratelimit.ts`); counters in Upstash Redis (`src/server/ratelimit.ts`), whose keys expire 2 × window + 1 second after first use, and the longest window is a day. The helper sentence holds only while `OPENAI_API_KEY` is set: then `src/intake/call.ts` calls OpenAI directly with `store: false`. With only `AI_GATEWAY_API_KEY` set the description goes through Vercel's AI Gateway instead, and that sentence must change. Retention: OpenAI's "Data controls in the OpenAI platform" (https://developers.openai.com/api/docs/guides/your-data, read 2026-12-21): the Responses API keeps application state 30 days "by default, or when the `store` parameter is set to `true`"; abuse-monitoring logs are kept "for up to 30 days, unless longer retention is required by law, or is reasonably necessary to protect our services or any third party from harm."
- Accuracy: prices and dates in `PRICING_SOURCES.md`; tiers and judgment marks in `MODEL_TIERS.md`. The engine (`src/engine/cost.ts`) uses the same token counts for every model. Long prompts and limits: `candidates()` in `src/engine/select.ts` leaves out a model whose long-prompt threshold (the snapshot's `longPromptAbove`) the line's input passes, and a model the request does not fit (`overLimit` in `src/schema/fit.ts`: the published input cap, then the context window). Today's model is never left out for its price band: past it, the line is priced at the base rate and says so (`src/engine/explain.ts`). A line that does not fit today's model is refused by the form with the same rule (`contextErrors` in `src/components/form/draft.ts`) and by `createReport` (`src/server/create-report.ts`), which stores nothing. Open values: `costOf` takes a stance, `"today"` for the current setup (the lowest reading) and `"alternative"` for every other (a cautious one); "Assumptions" in `PRICING_SOURCES.md` lists each reading, and the bound of about 5% of the caching discount on a routed line with no published cache lifetime. The routing shares are set low on purpose (`src/data/defaults.ts`, 0 for agentic). The cache hit rate treats a line's requests as sharing one prefix, which overstates caching when prefixes differ per user.
- The catch: Meterline is prominent, with the call button, when do-it-yourself savings or the committed-capacity line exceed $1,000 a month (`src/engine/index.ts`, `leadFormFor` in `src/components/report/view.ts`); the grade and headline exclude Meterline's 20%.
- Coverage: `role: "legacy"` models are never candidates (`src/engine/select.ts`); that covers older models still priced, two Mistral models no longer on Mistral's pricing table, and a retired DeepSeek model.

## Section menu

The sticky header's in-page links, in page order: Grade (the form) · How it works · FAQ · Sources (the footer's links). Beside them, the site name Rightsize links home.

## Footer

Where the numbers come from: PRICING_SOURCES.md and MODEL_TIERS.md, linking to https://github.com/Rohilalala/rightsize/blob/main/PRICING_SOURCES.md and https://github.com/Rohilalala/rightsize/blob/main/MODEL_TIERS.md.

## Page title and description

Title: Grade your LLM bill | Rightsize

Description: the subheadline.

Link previews: Open Graph and a Twitter `summary` card, both titled with the hero headline and described with the subheadline, `og:site_name` Rightsize, `og:type` website, `og:url` the home page. No preview image yet.

## Alternatives considered

| Headline | Subheadline | Why it lost |
| --- | --- | --- |
| Find the cheaper model that still does the job. (9 words) | Most teams never revisit their launch model. Describe your workload and see which cheaper models meet your quality bar, and what they would save. (24 words) | It leads with a savings promise, which is the claim this reader discounts first, and it covers one lever of four. |
| Is your LLM bill an A or an F? (9 words) | A free 0–100 grade for your LLM API spend, with today's cost, the cheaper setup, and the source for every price. (21 words) | The question shares well, but it reads like a quiz and says nothing about why the grade can be trusted. Kept for launch posts, where curiosity does the work. |

The chosen pair won because it names the product's two halves in the reader's order: a grade first (the same words as the "Grade your own LLM bill" link on every shared report, so a visitor from a shared link lands on a page that continues it), then an invitation to check the work, which is the reason a skeptic stays. The subheadline's last line answers the question this reader has before they ask it: will it tell me if there is nothing to save.
