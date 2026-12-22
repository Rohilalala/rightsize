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
  why: string; // said with the question, in the follow-up
  note?: string;
  unclear?: string; // when it was mentioned in a way we cannot use
  retry: string; // after a reply that is not an answer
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
    why: "It sets today's price, and what counts as cheaper.",
    retry:
      "Type a model from our price list, such as Claude Sonnet 5.6, or pick one.",
    unclear: "You named a model without saying which version.",
    note: "Every general text model these providers list a price for. Not here? Pick the closest one.",
    options: [],
  },
  requests: {
    name: "Requests",
    ask: "About how many requests a month?",
    why: "This turns a price into a bill.",
    retry: "Type a number, such as 40k a month.",
    options: ["1,000", "10,000", "100,000", "1,000,000"].map(about),
    gap: "It handles ___ requests a month.",
    unclear: "A rate per hour, minute or second needs the hours you run it.",
  },
  provider: {
    name: "Provider",
    ask: "Who do you buy it from?",
    why: "Prices and discounts differ by provider.",
    retry: "Type a provider, such as OpenAI.",
    options: [],
  },
  task: {
    name: "Task",
    ask: "What does it mostly do?",
    why: "A model can be strong at one kind of work and weak at another.",
    retry: "Say what it does, such as summarising calls.",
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
    why: "Every request pays for its whole prompt.",
    retry: "Type a number of tokens, or say short, medium or long.",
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
    why: "Answer tokens cost more than prompt tokens.",
    retry: "Type a number of tokens, or say short, medium or long.",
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
    why: "It decides which cheaper models we may suggest.",
    retry: "Say the best, good enough, or the cheapest.",
    unclear: "You mentioned a setting such as medium, high or max.",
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
    why: "Repeated text can be cached at a lower price.",
    retry: "Answer yes or no.",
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
    why: "Work that can wait can use batch prices, often half.",
    retry: "Answer yes or no.",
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
  prices: "Prices are for 1M tokens in / out, before discounts.",
  tokens: "About ___ tokens",
  exact: "Type an exact number",
  skip: "Not sure? Skip it. We fill in a usual value and mark it for you to check.",
  close: "Close",
  which: "which one?",
  start: "Start with what it does, the model and the monthly requests.",
  odd: "Model names to check:",
  // Asked for a name that could be several models, or none.
  whichName: 'You wrote "___". Which one is it?',
  whyName: "The versions have different prices.",
  goneName: "___ was shut down on",
  goneNow: "Which model do you run now?",
  goneHint: "The provider suggests",
  notOurs: "We do not have a price for it. Pick the closest one.",
  retryName: "Type its name and version, or pick one.",
  // Asked when several models share one number of requests.
  splitAsk:
    "You named ___ models and one number of requests. How do they share it?",
  splitWhy: "Each model is priced on its own requests.",
  splitRetry: "Say evenly, or that each one gets that many.",
  splitOptions: [
    {
      label: "Evenly",
      hint: "The number is the total",
      add: "The requests are split evenly between these ___",
    },
    {
      label: "Each gets that many",
      hint: "The number is per model",
      add: "That many requests go to each of these ___",
    },
  ],
  still: "Still needed:",
  and: "and",
  enough: "Enough to grade. Add more for a closer number.",
  complete: "Everything is here.",
  // The follow-up questions, after the button is pressed.
  chat: "Follow-up questions",
  got: "Got it so far:",
  missingOne: "One thing to clear up.",
  missingMany: "___ things to clear up. You can skip any of them.",
  none: "We can only work out what an LLM workload costs, and we could not see one in that. Let's start with the basics. If you wrote in another language, send it as it is.",
  several:
    "You described more than one job. These answers count for all of them; you can change each one in the form.",
  forAll: "The rest applies to all of them.",
  noted: "Noted.",
  off: "We could not read that as an answer.",
  // Added when the reply looks like talk about something else.
  onlyHere: "We can only talk about your LLM workload here.",
  laterForm: "Fine. You can add it in the form.",
  laterUsual:
    "Fine. We will fill in a usual value and mark it for you to check.",
  done: "That is everything. Reading it now…",
  reply: "Type your answer",
  send: "Send",
  left: "___ to go",
  skipOne: "Skip this one",
  now: "Grade it now",
  asIs: "Send it as it is",
  edit: "Edit my description",
  again: "Try again",
};
