// The home page's words. LANDING_COPY.md at the repo root holds the same text
// with the reasoning behind it; landing.test.ts fails if the two drift apart
// or the headline and subheadline grow past the brief's word limits.

export const TITLE = "Grade your LLM bill | Rightsize";

export const HEADLINE = "Grade your LLM bill. Then check our math.";

export const SUBHEADLINE =
  "See what your workload costs today, what cheaper models and discounts would save, and the source for every price. Already efficient? The report says so.";

export const CTA = "Grade my LLM bill";
export const CTA_NOTE = "Free. No sign-up, no API key.";

export const STEPS: { title: string; body: string }[] = [
  {
    title: "Describe your workload",
    body: "For each line: the model, requests a month, average tokens in and out, the task, and the quality you need. Or write it in plain English and an AI model fills in the form for you to check.",
  },
  {
    title: "Get a grade",
    body: "The score is what your bill could be as a share of what it is now, so 100 means nothing to cut. 90 or more is an A; under 35 is an F.",
  },
  {
    title: "Check the math",
    body: "Each line shows what a model switch, routing, caching and batch would save. Open it for the inputs used and the price pages, with the date they were read.",
  },
];

export const MOCKED_NOTE =
  "These are placeholders, not quotes from real customers.";

export const QUOTES: { text: string; who: string }[] = [
  {
    text: "It gave our support bot an A and said nothing needed changing. That is why I believed the rest of the report.",
    who: "Engineering lead, Series A startup (mocked)",
  },
  {
    text: "Our nightly ticket tagger ran on a frontier model. The report named a smaller model that qualifies and linked the leaderboard behind that call.",
    who: "Founder, seed-stage startup (mocked)",
  },
];

// Each answer is a list of paragraphs.
export const FAQ: { q: string; a: string[] }[] = [
  {
    q: "Is my data stored?",
    a: [
      "The form saves itself in your browser's local storage, so a reload keeps your work. Nothing leaves your browser until you press Calculate or “Fill the form from this”.",
      "Calculate sends the workload to our server, which recalculates it and stores the workload and its result under a random 12-character ID. That ID is your report's link: anyone who has it can open the report and see your line labels, models, volumes, token counts and savings. The report is not listed anywhere, asks search engines not to index it, and has no expiry date or delete button.",
      "“Fill the form from this” sends your description once, through Vercel's AI Gateway, to a language model that turns it into form fields. Our server does not save the description.",
      "The form under your report keeps your email, any company, role and monthly spend you choose to add, and whether you asked for a call, in a table the public report never reads. Each request gets at most one email with your report's link, sent through our email provider, Resend, and nothing else: a request to hear when prices drop is stored, but no price-change emails are sent. To cap emails per address, a hashed form of your address is kept as a rate-limit key for up to about two days.",
      "There is no account. To stop abuse, your IP address is the key for rate-limit counters, which expire within about two days.",
    ],
  },
  {
    q: "How accurate is this?",
    a: [
      "As accurate as the averages you enter. The math is plain code with no AI in it, so the same workload gets the same answer every time.",
      "Every price comes from the provider's own pricing pages and documentation, and the report links each page it used with the date it was read.",
      "Which models are good enough for each task comes from public leaderboards and provider documentation. No public benchmark measures classification, summarisation or RAG across these models, so those placements are judgment calls, and MODEL_TIERS.md marks every judgment call. A leaderboard is not your data: test a recommended model on your own prompts before you switch.",
      "Not modelled: tokenizers (the same text is a different number of tokens on different models, and the tool uses your counts for all of them, which can move a figure either way), the higher rates some providers charge for very long prompts (the report warns on any line over 100,000 input tokens), and DeepSeek's off-peak prices.",
      "Where it has to assume, it assumes low: a 5-minute cache lifetime where a provider does not publish one, no caching on batched requests, and conservative routing shares (none for agentic work).",
    ],
  },
  {
    q: "It's free. What's the catch?",
    a: [
      "Rightsize is free because it is how Meterline finds customers. Meterline sells discounted committed LLM capacity and a routing gateway.",
      "When a report finds more than $1,000 a month to save, or committed capacity alone would save that much, it shows Meterline prominently, with a “Book a call with Meterline” button that leads to the email form under the report, where you can ask for the call. Otherwise Meterline gets one quiet line and no button.",
      "The grade and the headline savings never include Meterline. Its discount is a separate line, assumed to be a flat 20% off list price. If your setup is already efficient, the report says so.",
    ],
  },
  {
    q: "Do I need to share an API key or my prompts?",
    a: [
      "No. Rightsize never connects to your provider account, and it asks for the length of your prompts in tokens, not their text.",
      "If you use the plain-English box, describe the workload rather than pasting real prompts: that text goes to a language model.",
    ],
  },
  {
    q: "Which providers and models does it cover?",
    a: [
      "OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight models hosted on Together. For each: its current flagship, its smallest current model, and mid-tier models where they exist.",
      "Older models still on a provider's price list can be entered as what you run today, but they are never recommended. Fine-tuned and self-hosted models are not covered.",
    ],
  },
];
