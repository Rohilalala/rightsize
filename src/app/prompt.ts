import type { SpotKey } from "@/components/home/spot";

// The words of the home page's prompt box (components/home/PromptBox.tsx).
// Here, not in landing.ts, because most of them show only at some moments;
// LANDING_COPY.md holds them too (demo.test.ts).
export const PROMPT_WORDS = {
  label: "Describe your workload in your own words",
  placeholder:
    "What do you use an LLM for, on which model, and how many requests a month?",
  reading: "Reading…",
  tryOne: "Try an example",
  manual: "Fill in the form yourself",
  // The checklist under the text. `add` is the sentence a press adds, with a
  // gap (___) to type in.
  checklist: "What your description covers",
  local: "Checked in your browser as you type, without AI.",
  parts: {
    model: { name: "Model", add: "The model is ___." },
    requests: { name: "Requests", add: "It handles ___ requests a month." },
    provider: { name: "Provider", add: "The provider is ___." },
    task: { name: "Task", add: "It is used for ___." },
    input: { name: "Prompt size", add: "The average prompt is ___ tokens." },
    output: { name: "Answer size", add: "The average answer is ___ tokens." },
    quality: { name: "Quality", add: "The quality needed is ___." },
    repeats: {
      name: "Repeated prompt",
      add: "Every request has the same system prompt.",
    },
    wait: { name: "Can wait", add: "The work can wait overnight." },
  } satisfies Record<SpotKey, { name: string; add: string }>,
  which: "which version?",
  start: "Start with what it does, the model and the monthly requests.",
  still: "Still needed:",
  and: "and",
  enough: "Enough to grade. Add more for a closer number.",
  complete: "Everything is here.",
};
