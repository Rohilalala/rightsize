# Landing copy

The copy on Rightsize's home page (`/`), with the reasoning behind it.

**Reader:** an engineering lead or founder who pays the company's LLM API bill. They arrive cold from a tweet, a newsletter, Hacker News, or someone's shared report. They have seen savings calculators before and expect this one to inflate the number to sell them something.

**Tone:** plain words, no exclamation marks, no promised percentages. Numbers appear only where the product produces them. The page leads with what the reader can check, not with how much they will save.

The page reads its text from `src/app/landing.ts`. `src/app/landing.test.ts` fails if the page and this file stop matching word for word, if the headline or subheadline goes past the brief's limits, or if a required FAQ question goes missing.

## Hero headline

Grade your LLM bill. Then check our math.

(8 words; limit 10)

## Subheadline

See what your workload costs today, what cheaper models and discounts would save, and the source for every price. Already efficient? The report says so.

(25 words; limit 25)

## Primary CTA

Button: **Grade my LLM bill**

Under it: Free. No sign-up, no API key.

The button jumps to the form directly below the hero; there is no second page. The form's own submit button stays **Calculate**, because by then the reader is doing the work, not being invited to.

## How it works

1. **Describe your workload.** For each line: the model, requests a month, average tokens in and out, the task, and the quality you need. Or write it in plain English and an AI model fills in the form for you to check.
2. **Get a grade.** The score is what your bill could be as a share of what it is now, so 100 means nothing to cut. 90 or more is an A; under 35 is an F.
3. **Check the math.** Each line shows what a model switch, routing, caching and batch would save. Open it for the inputs used and the price pages, with the date they were read.

## Social proof (mocked)

**MOCKED.** Rightsize had no users when this was written (2026-12-21). The quotes below are invented placeholders that show where real quotes would go; they are not customers. On the page the block's heading, Testimonials, carries a "Mocked" tag, the note under it reads "These are placeholders, not quotes from real customers.", and each attribution ends in "(mocked)". There are no logos, user counts or company names.

> It gave our support bot an A and said nothing needed changing. That is why I believed the rest of the report.
>
> Engineering lead, Series A startup (mocked)

> Our nightly ticket tagger ran on a frontier model. The report named a smaller model that qualifies and linked the leaderboard behind that call.
>
> Founder, seed-stage startup (mocked)

Each mocked quote describes something the product really does: an efficient setup is told so, and a recommended switch links the leaderboard or document its tier came from.

## FAQ

Two questions are the brief's. The other three are what this reader asks next: what the catch is in a free tool, whether it needs access to their account or prompts, and whether it covers the models they use.

### Is my data stored?

The form saves itself in your browser's local storage, so a reload keeps your work. Nothing leaves your browser until you press Calculate or “Fill the form from this”.

Calculate sends the workload to our server, which recalculates it and stores the workload and its result under a random 12-character ID. That ID is your report's link: anyone who has it can open the report and see your line labels, models, volumes, token counts and savings. The report is not listed anywhere, asks search engines not to index it, and has no expiry date or delete button.

“Fill the form from this” sends your description once, through Vercel's AI Gateway, to a language model that turns it into form fields. Our server does not save the description.

The form under your report keeps your email, any company, role and monthly spend you choose to add, and whether you asked for a call, in a table the public report never reads. Each request gets at most one email with your report's link, sent through our email provider, Resend, and nothing else: a request to hear when prices drop is stored, but no price-change emails are sent. To cap emails per address, a hashed form of your address is kept as a rate-limit key for up to about two days.

There is no account. To stop abuse, your IP address is the key for rate-limit counters, which expire within about two days.

### How accurate is this?

As accurate as the averages you enter. The math is plain code with no AI in it, so the same workload gets the same answer every time.

Every price comes from the provider's own pricing pages and documentation, and the report links each page it used with the date it was read.

Which models are good enough for each task comes from public leaderboards and provider documentation. No public benchmark measures classification, summarisation or RAG across these models, so those placements are judgment calls, and MODEL_TIERS.md marks every judgment call. A leaderboard is not your data: test a recommended model on your own prompts before you switch.

Not modelled: tokenizers (the same text is a different number of tokens on different models, and the tool uses your counts for all of them, which can move a figure either way), the higher rates some providers charge for very long prompts (the report warns on any line over 100,000 input tokens), and DeepSeek's off-peak prices.

Where it has to assume, it assumes low: a 5-minute cache lifetime where a provider does not publish one, no caching on batched requests, and conservative routing shares (none for agentic work).

### It's free. What's the catch?

Rightsize is free because it is how Meterline finds customers. Meterline sells discounted committed LLM capacity and a routing gateway.

When a report finds more than $1,000 a month to save, or committed capacity alone would save that much, it shows Meterline prominently, with a “Book a call with Meterline” button that leads to the email form under the report, where you can ask for the call. Otherwise Meterline gets one quiet line and no button.

The grade and the headline savings never include Meterline. Its discount is a separate line, assumed to be a flat 20% off list price. If your setup is already efficient, the report says so.

### Do I need to share an API key or my prompts?

No. Rightsize never connects to your provider account, and it asks for the length of your prompts in tokens, not their text.

If you use the plain-English box, describe the workload rather than pasting real prompts: that text goes to a language model.

### Which providers and models does it cover?

OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight models hosted on Together. For each: its current flagship, its smallest current model, and mid-tier models where they exist.

Older models still on a provider's price list can be entered as what you run today, but they are never recommended. Fine-tuned and self-hosted models are not covered.

## Page title and description

Title: Grade your LLM bill | Rightsize

Description: the subheadline.

Link previews: Open Graph and a Twitter `summary` card, both titled with the hero headline and described with the subheadline, `og:site_name` Rightsize, `og:type` website, `og:url` the home page. No preview image yet.

A footer line links "Where the numbers come from" to `PRICING_SOURCES.md` and `MODEL_TIERS.md` in the public repository.

## Alternatives considered

| Headline | Subheadline | Why it lost |
| --- | --- | --- |
| Find the cheaper model that still does the job. (9 words) | Most teams never revisit their launch model. Describe your workload and see which cheaper models meet your quality bar, and what they would save. (24 words) | It leads with a savings promise, which is the claim this reader discounts first, and it covers one lever of four. |
| Is your LLM bill an A or an F? (9 words) | A free 0–100 grade for your LLM API spend, with today's cost, the cheaper setup, and the source for every price. (21 words) | The question shares well, but it reads like a quiz and says nothing about why the grade can be trusted. Kept for launch posts, where curiosity does the work. |

The chosen pair won because it names the product's two halves in the reader's order: a grade first (the same words as the "Grade your own LLM bill" link on every shared report, so a visitor from a shared link lands on a page that continues it), then an invitation to check the work, which is the reason a skeptic stays. The subheadline's last line answers the question this reader has before they ask it: will it tell me if there is nothing to save.
