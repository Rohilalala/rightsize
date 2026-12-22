// Every word the home page shows, its metadata included. LANDING_COPY.md at
// the repo root holds the same text with the reasoning behind it;
// landing.test.ts checks the two against each other and against the page.

const REPO = "https://github.com/Rohilalala/rightsize/blob/main";

export const SITE_NAME = "Rightsize";

export const TITLE = "Grade your LLM bill | Rightsize";

export const HEADLINE = "Grade your LLM bill. Then check our math.";

export const SUBHEADLINE =
  "See what your workload costs today, what cheaper models and discounts would save, and the source for every price. Already efficient? The report says so.";

export const CTA = "Grade my LLM bill";
export const CTA_NOTE = "Free. No sign-up, no API key.";

export const HEADINGS = {
  how: "How it works",
  quotes: "Testimonials",
  faq: "Questions",
};

export const STEPS: { title: string; body: string }[] = [
  {
    title: "Describe your workload",
    body: "Write it in plain English and an AI model fills in the form for you to check. Or fill it in yourself: the model, requests a month, average tokens in and out, the task, and the quality you need.",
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

// The tag beside the testimonials heading: the quotes are placeholders, and
// the page says so.
export const MOCKED = "Mocked";
export const MOCKED_NOTE =
  "These are placeholders, not quotes from real customers.";

export const QUOTES: { text: string; who: string }[] = [
  {
    text: "“It gave our support bot an A and said nothing needed changing. That is why I believed the rest of the report.”",
    who: "Engineering lead, Series A startup (mocked)",
  },
  {
    text: "“Our code-generation feature ran on the flagship model. The report named a cheaper one that clears our quality bar and linked the coding leaderboard behind that call.”",
    who: "Founder, seed-stage startup (mocked)",
  },
];

// Each answer is a list of paragraphs.
export const FAQ: { q: string; a: string[] }[] = [
  {
    q: "Is my data stored?",
    a: [
      "Yes: your report is saved so its link keeps working, and anyone with the link can open it. Your email and company are kept in a separate private table and never appear on it.",
      "The form saves itself in your browser's local storage, so a reload keeps your work. Nothing leaves your browser until you press “Grade my LLM bill” in the box at the top, or Calculate.",
      "Calculate sends the workload to our server, which recalculates it and stores the workload and its result under a random 12-character ID. That ID is your report's link. Anyone with the link sees everything you entered for the workload, labels included, and the results. The report is not listed anywhere, asks search engines not to index it, and has no expiry date or delete button.",
      "“Grade my LLM bill” sends your description once to OpenAI's API, which turns it into form fields. Our server does not save the description, and we ask OpenAI not to store it; OpenAI may still keep it in its abuse-monitoring logs for up to 30 days, or longer if the law requires it or it is needed to protect its services or others from harm.",
      "Your email, and any company, role, monthly spend or call request you add, go to a private table that Meterline reads; the public report never reads it. We try to email you your report's link, through our email provider, Resend. Price-drop requests are stored; nothing sends price-change emails yet. If you ask for a call, you get a link to book it, or the request is saved for a person at Meterline to follow up by email; the tool does not send that itself. To cap emails per address, a hashed form of your address is kept as a rate-limit key in Upstash Redis for up to about two days.",
      "There is no account. To stop abuse, your IP address is the key for rate-limit counters, which expire within about two days.",
    ],
  },
  {
    q: "How accurate is this?",
    a: [
      "As accurate as the averages you type in: the math is plain code, and every price links to the provider's own page. Which model is good enough comes from public leaderboards, so test on your own prompts before you switch.",
      "The math is plain code with no AI in it, so the same workload gets the same answer every time.",
      "Every price comes from the provider's own pricing pages and documentation, and the report links each page it used with the date it was read.",
      "Which models are good enough for each task comes from public leaderboards and provider documentation. No current public leaderboard measures classification, summarisation or RAG across these models, so a general-capability index stands in for those three. MODEL_TIERS.md marks every placement that rests on judgment, those included. A leaderboard is not your data: test a recommended model on your own prompts before you switch.",
      "Your token counts are used for every model, though tokenizers and reasoning output differ between models, so a figure can move either way. A prompt past a provider's long-prompt threshold is priced at the higher rate, no other model is recommended for requests that would not fit its context window or published input limit, and if your requests would not fit the model you run today, the form asks you to correct the line.",
      "Where a provider does not publish a number or words a rule two ways, today's setup is priced at the reading that makes today's bill lowest and every alternative at a cautious one (except that a recommendation from your model's provider, at list prices no higher, shares that reading on each point your model leaves open too), so these readings never make today's bill look higher, though an alternative can still cost more than shown. Routing shares are conservative judgments, with none for agentic work. Three more things can still make a saving look too high: every request in a line is assumed to share one cached prefix, a recommendation from your model's provider is assumed to hit the cache inside a batch as often as your model does, and when part of a line is routed away from a model with no published cache lifetime, the saving can be high by up to about 5% of the caching discount today's bill gets on that line. DeepSeek's cheaper off-peak hours are counted only at today's reading; PRICING_SOURCES.md lists every assumption in full.",
    ],
  },
  {
    q: "It's free. What's the catch?",
    a: [
      "Rightsize is free because it is how Meterline finds customers. Meterline sells discounted committed LLM capacity and a routing gateway.",
      "Above $1,000 a month of savings, or of committed-capacity discount alone, the report shows Meterline with a “Book a call with Meterline” button that leads to the form under the report. Below that, one line and no button.",
      "The grade and the headline savings never include Meterline. Its discount is a separate line, assumed to be a flat 20% off list price. If your setup is already efficient, the report says so.",
    ],
  },
  {
    q: "Do I need to share an API key or my prompts?",
    a: [
      "No. Rightsize never connects to your provider account, and it asks for the length of your prompts in tokens, not their text.",
      "If you use the box at the top, describe the workload rather than pasting real prompts: that text goes to a language model.",
    ],
  },
  {
    q: "Which providers and models does it cover?",
    a: [
      "OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight models hosted on Together. You can enter any general text model these providers list a price for, older ones included. Fine-tuned and self-hosted models are not covered, nor are models made for one job, such as speech, images or embeddings.",
      "We have rated 22 of them for quality, from public leaderboards and provider documentation: each provider's current flagship, its smallest current model, and mid-tier models where they exist. The others can be entered as what you run today, but the tool never recommends switching to one. A model that has been shut down has no price; the box says what its provider suggests instead.",
    ],
  },
];

// The workload step around the form.
export const STEP = {
  label: "Step 2 of 3",
  title: "Check the details",
  help: "One row per model you call. The box above fills these in, or you can. Check the values marked •, then press Calculate.",
};

// The section menu in the sticky header (components/SiteHeader.tsx), in page
// order: the form, How it works, the FAQ, and the footer's sources.
export const MENU = {
  grade: "Grade",
  how: "How it works",
  faq: "FAQ",
  sources: "Sources",
};

export const FOOTER = {
  lead: "Where the numbers come from:",
  links: [
    { text: "PRICING_SOURCES.md", href: `${REPO}/PRICING_SOURCES.md` },
    { text: "MODEL_TIERS.md", href: `${REPO}/MODEL_TIERS.md` },
  ],
};
