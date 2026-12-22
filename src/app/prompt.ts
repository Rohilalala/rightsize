import type { SpotKey } from "@/components/home/spot";
import { QUALITY_TEXT, TASK_LABELS } from "@/schema/labels";

// The words of the home page's prompt box (components/home/PromptBox.tsx).
// Here, not in landing.ts, because most of them show only at some moments;
// LANDING_COPY.md holds them too (demo.test.ts).

// One answer a visitor can pick: what it is called, what it means, and the
// sentence it writes into the description. The sentences use the words the
// AI helper is told to look for (intake/prompt.ts).
export interface PartOption {
  label: string;
  hint?: string;
  add: string;
}
export interface Part {
  name: string;
  ask: string;
  note?: string;
  options: PartOption[]; // model and provider: made from the price list
  gap?: string; // a sentence with a gap (___) for an exact number
}

const about = (n: string): PartOption => ({
  label: `About ${n}`,
  add: `About ${n} requests a month.`,
});

const parts: Record<SpotKey, Part> = {
  model: {
    name: "Model",
    ask: "Which model do you run today?",
    note: "Not listed? Type its name and the AI picks the closest one for you to check.",
    options: [],
  },
  requests: {
    name: "Requests",
    ask: "About how many requests a month?",
    options: ["1,000", "10,000", "100,000", "1,000,000"].map(about),
    gap: "It handles ___ requests a month.",
  },
  provider: { name: "Provider", ask: "Who do you buy it from?", options: [] },
  task: {
    name: "Task",
    ask: "What does it mostly do?",
    options: [
      {
        label: TASK_LABELS.chat,
        hint: "Support bots, assistants",
        add: "It is a chat with people.",
      },
      {
        label: TASK_LABELS.classification,
        hint: "Tagging, sorting, pulling out fields",
        add: "It classifies or extracts data.",
      },
      {
        label: TASK_LABELS.summarisation,
        hint: "Calls, documents, threads",
        add: "It summarises text.",
      },
      {
        label: TASK_LABELS.code,
        hint: "Writing or reviewing code",
        add: "It writes and reviews code.",
      },
      {
        label: TASK_LABELS.rag,
        hint: "Answers from your own documents",
        add: "It answers questions from our documents.",
      },
      {
        label: TASK_LABELS.agentic,
        hint: "Several steps, using tools",
        add: "It does multi-step work with tools.",
      },
    ],
  },
  input: {
    name: "Prompt size",
    ask: "How long is a typical prompt?",
    note: "Count everything you send: instructions, context and the question. 750 words is about 1,000 tokens.",
    options: [
      { label: "Short", add: "It uses short prompts." },
      { label: "Medium", add: "It uses medium-length prompts." },
      { label: "Long", add: "It uses long prompts." },
    ],
    gap: "The average prompt is ___ tokens.",
  },
  output: {
    name: "Answer size",
    ask: "How long is a typical answer?",
    options: [
      { label: "Short", add: "It gives short answers." },
      { label: "Medium", add: "It gives medium-length answers." },
      { label: "Long", add: "It gives long answers." },
    ],
    gap: "The average answer is ___ tokens.",
  },
  quality: {
    name: "Quality",
    ask: "Which models would you accept for this work?",
    note: "This is not reasoning effort. Low, medium and high are settings of one model.",
    options: [
      {
        label: QUALITY_TEXT.frontier[0],
        hint: QUALITY_TEXT.frontier[1],
        add: "It needs the best model available.",
      },
      {
        label: QUALITY_TEXT.good_enough[0],
        hint: QUALITY_TEXT.good_enough[1],
        add: "A strong model below the very best is good enough.",
      },
      {
        label: QUALITY_TEXT.cheapest[0],
        hint: QUALITY_TEXT.cheapest[1],
        add: "The cheapest model that does the job is fine.",
      },
    ],
  },
  repeats: {
    name: "Repeated text",
    ask: "Does the same long text go with every request?",
    options: [
      {
        label: "Yes",
        hint: "Long instructions, examples or a document",
        add: "The same long instructions go with every request.",
      },
      {
        label: "No",
        hint: "Each prompt is different",
        add: "Nothing long repeats between requests.",
      },
    ],
  },
  wait: {
    name: "Can wait",
    ask: "Could the answers wait up to a day?",
    options: [
      {
        label: "Yes",
        hint: "Batch prices can apply",
        add: "It can wait overnight.",
      },
      {
        label: "No",
        hint: "Someone is waiting for each one",
        add: "Someone waits for each answer.",
      },
    ],
  },
};

export const PROMPT_WORDS = {
  label: "Describe your workload in your own words",
  placeholder:
    "What do you use an LLM for, on which model, and how many requests a month?",
  reading: "Reading…",
  tryOne: "Try an example",
  manual: "Fill in the form yourself",
  // The checklist under the text; pressing a part shows its answers.
  checklist: "What your description covers",
  local: "Checked in your browser as you type, without AI.",
  parts,
  modelIs: "The model is ___.",
  providerIs: "The provider is ___.",
  older: "Older model",
  tokens: "About ___ tokens",
  exact: "Type an exact number",
  skip: "Not sure? Skip it. We fill in a usual value and mark it for you to check.",
  close: "Close",
  which: "which one?",
  start: "Start with what it does, the model and the monthly requests.",
  odd: "Model names to check:",
  still: "Still needed:",
  and: "and",
  enough: "Enough to grade. Add more for a closer number.",
  complete: "Everything is here.",
};
