import type { ModelPrice, PriceSnapshot } from "@/data/types";
import { snapshot as previous } from "./2026-12-20";

// The 2026-12-20 snapshot plus Claude Opus 5.6 and Claude Sonnet 5.6, read on
// 2026-12-22 from the same Anthropic pages. Every other price is unchanged
// and keeps the date it was read. The older file stays: reports made before
// this one name it.

const DOCS = "https://platform.claude.com/docs/en";

const claude = (
  id: string,
  name: string,
  inputPerM: number,
  outputPerM: number,
  readPerM: number,
  writePerM: number,
): ModelPrice => ({
  id,
  provider: "anthropic",
  name,
  role: "mid",
  inputPerM,
  outputPerM,
  caching: {
    kind: "explicit",
    readPerM,
    writePerM, // the 5-minute cache write
    ttlSeconds: 300,
    sourceUrl: `${DOCS}/build-with-claude/prompt-caching`,
    minPrefixTokens: 512,
    minPrefixSourceUrl: `${DOCS}/build-with-claude/prompt-caching#cache-limitations`,
    minPrefixOf: "unclear",
    withBatch: "combines",
    withBatchSourceUrl: `${DOCS}/about-claude/pricing`,
  },
  batchDiscount: 0.5,
  batchSourceUrl: `${DOCS}/about-claude/pricing#batch-processing`,
  sourceUrl: `${DOCS}/about-claude/pricing#model-pricing`,
  checkedOn: "2026-12-22",
  contextWindow: 1_000_000,
  contextSourceUrl: `${DOCS}/about-claude/models/overview`,
  contextPublishedAs: "1M tokens",
  limitsCheckedOn: "2026-12-22",
});

const added = [
  claude("claude-opus-5-6", "Claude Opus 5.6", 4, 20, 0.2, 5),
  claude("claude-sonnet-5-6", "Claude Sonnet 5.6", 2, 10, 0.1, 2.5),
];

export const snapshot: PriceSnapshot = {
  id: "2026-12-22",
  // After Claude Fable 5.2, so a provider's models stay together.
  models: previous.models.flatMap((m) =>
    m.id === "claude-fable-5-2" ? [m, ...added] : [m],
  ),
};
