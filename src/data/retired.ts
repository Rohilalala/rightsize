// Models people still name that no longer answer: what the provider says to
// use instead, from its own deprecations page, read on 2026-12-22. Used only
// to tell the writer; none of them can be priced. Where the suggested model
// has itself been shut down, this names the one suggested for that.
export interface RetiredModel {
  name: string;
  provider: string; // as the form names it
  on: string; // YYYY-MM-DD, the shutdown date
  instead: string; // a name in the price snapshot
}

export const RETIRED_SOURCES = {
  OpenAI: "https://developers.openai.com/api/docs/deprecations",
  Google: "https://aistudio.google.com/docs/deprecations",
  Anthropic:
    "https://platform.claude.com/docs/en/about-claude/model-deprecations",
};

const openai = (name: string, on: string, instead: string): RetiredModel => ({
  name,
  provider: "OpenAI",
  on,
  instead,
});

export const retired: RetiredModel[] = [
  openai("GPT-5 mini", "2026-12-11", "GPT-6.1 Terra"),
  openai("GPT-5 nano", "2026-12-11", "GPT-6 Luna"),
  openai("GPT-5 pro", "2026-12-11", "GPT-6.2 Sol"),
  openai("GPT-5", "2026-12-11", "GPT-6.2 Sol"),
  openai("o3-pro", "2026-12-11", "GPT-6.2 Sol"),
  openai("o3-mini", "2026-10-23", "GPT-5.6 Sol"),
  openai("o3", "2026-12-11", "GPT-6.2 Sol"),
  openai("o4-mini", "2026-10-23", "GPT-5.6 Terra"),
  openai("o1-pro", "2026-10-23", "GPT-5.6 Sol"),
  openai("o1-mini", "2025-10-27", "GPT-5.6 Terra"),
  openai("o1", "2026-10-23", "GPT-5.6 Sol"),
  openai("GPT-4.1 nano", "2026-10-23", "GPT-5.6 Luna"),
  openai("GPT-4 Turbo", "2026-10-23", "GPT-5.6 Sol"),
  openai("GPT-4", "2026-10-23", "GPT-5.6 Sol"),
  openai("GPT-3.5 Turbo", "2026-10-23", "GPT-5.6 Terra"),
  openai("GPT-3.5", "2026-10-23", "GPT-5.6 Terra"),
  ...(
    [
      ["Claude 3.7 Sonnet", "2026-02-19", "Claude Sonnet 5.5"],
      ["Claude 3.5 Sonnet", "2025-10-28", "Claude Sonnet 5.5"],
      ["Claude 3.5 Haiku", "2026-02-19", "Claude Haiku 4.5"],
      ["Claude 3 Haiku", "2026-04-20", "Claude Haiku 4.5"],
    ] as const
  ).map(([name, on, instead]) => ({
    name,
    provider: "Anthropic",
    on,
    instead,
  })),
  {
    name: "Gemini 2.0 Flash-Lite",
    provider: "Google",
    on: "2026-06-01",
    instead: "Gemini 3.1 Flash-Lite",
  },
  {
    name: "Gemini 2.0 Flash",
    provider: "Google",
    on: "2026-06-01",
    instead: "Gemini 3.6 Flash",
  },
  {
    name: "Gemini 3 Pro",
    provider: "Google",
    on: "2026-03-09",
    instead: "Gemini 3.1 Pro Preview",
  },
];
