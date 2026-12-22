import type { DemoStep } from "@/components/home/HeroDemo";
import { LEVERS } from "@/components/report/view";
import { engineData } from "@/data";
import { type Length, TOKEN_DEFAULTS } from "@/data/defaults";
import { runEngine } from "@/engine";
import type { TaskType } from "@/schema/workload";

// The home page's sample workloads, priced by the real engine when the page
// is rendered (at build time: `/` is static). Server-only: it imports the
// engine and the price data; the page hands the client plain numbers. The
// demo's words are here, not in landing.ts, because its text changes;
// LANDING_COPY.md holds them too (demo.test.ts).

export const DEMO_WORDS = {
  // The sample sentence around its four changing parts.
  sentence: ["We run a", "on", ", about", "requests a month,", "."],
  caption: "Sample workloads, priced by the same engine as your report.",
  today: "Today",
  could: "Could be",
  year: "Saved a year",
  perMonth: "/month",
  outOf: "/ 100",
  kept: "Still paid",
  levers: {
    downgrade: "Model switch",
    routing: "Routing",
    caching: "Caching",
    batch: "Batch",
  },
  sample: "Sample",
  pause: "Pause the samples",
  play: "Play the samples",
};

// Setups teams really run: a mid-range model picked at launch and never
// revisited, and one that is already right. Nobody puts a support bot on a
// flagship.
// `task`, `model`, `volume` and `detail` are the words shown; the rest is
// the workload priced. demo.test.ts fails if the two disagree. Everything
// not stated is the form's default for a new line.
export const DEMO_LINES: {
  words: { task: string; model: string; volume: string; detail: string };
  modelId: string;
  requestsPerMonth: number;
  task: TaskType;
  length: Length;
  cachedPrefixShare: number;
  batchableShare: number;
}[] = [
  {
    words: {
      task: "support bot",
      model: "Claude Sonnet 4.6",
      volume: "80,000",
      detail: "with a long shared system prompt",
    },
    modelId: "claude-sonnet-4-6",
    requestsPerMonth: 80_000,
    task: "chat",
    length: "long",
    cachedPrefixShare: 0.8,
    batchableShare: 0,
  },
  {
    words: {
      task: "call summariser",
      model: "GPT-5.4",
      volume: "20,000",
      detail: "and most of it can wait overnight",
    },
    modelId: "gpt-5.4",
    requestsPerMonth: 20_000,
    task: "summarisation",
    length: "medium",
    cachedPrefixShare: 0,
    batchableShare: 0.8,
  },
  {
    words: {
      task: "ticket tagger",
      model: "GPT-6 Luna",
      volume: "200,000",
      detail: "with medium-length prompts",
    },
    modelId: "gpt-6-luna",
    requestsPerMonth: 200_000,
    task: "classification",
    length: "medium",
    cachedPrefixShare: 0,
    batchableShare: 0,
  },
  {
    words: {
      task: "docs Q&A bot",
      model: "Claude Sonnet 5.5",
      volume: "40,000",
      detail: "with a long shared system prompt",
    },
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 40_000,
    task: "rag",
    length: "long",
    cachedPrefixShare: 0.8,
    batchableShare: 0,
  },
  {
    words: {
      task: "code reviewer",
      model: "GPT-6.2 Sol",
      volume: "12,000",
      detail: "with medium-length prompts",
    },
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 12_000,
    task: "code",
    length: "medium",
    cachedPrefixShare: 0,
    batchableShare: 0,
  },
];

export function sampleSentence(w: (typeof DEMO_LINES)[number]["words"]) {
  const [a, b, c, d, end] = DEMO_WORDS.sentence;
  return `${a} ${w.task} ${b} ${w.model}${c} ${w.volume} ${d} ${w.detail}${end}`;
}

// The prompt box's examples: the same sentences.
export const promptExamples = () =>
  DEMO_LINES.map(({ words }) => ({
    label: words.task.charAt(0).toUpperCase() + words.task.slice(1),
    text: sampleSentence(words),
  }));

export function demoSteps(): DemoStep[] {
  return DEMO_LINES.map(({ words, length, ...line }, i) => {
    const { grade, totals } = runEngine(
      {
        lines: [
          {
            ...line,
            id: `demo-${i}`,
            label: "",
            quality: "good_enough",
            inputTokens: TOKEN_DEFAULTS[line.task].input[length],
            outputTokens: TOKEN_DEFAULTS[line.task].output[length],
            usesCaching: false,
            usesBatch: false,
          },
        ],
      },
      engineData,
    );
    return {
      words,
      letter: grade.letter,
      score: grade.score,
      current: totals.current,
      optimised: totals.optimised,
      annual: totals.annualSavings,
      savings: LEVERS.map((lever) => ({ lever, value: totals.savings[lever] })),
    };
  });
}
