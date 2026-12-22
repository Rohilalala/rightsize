import { z } from "zod";
import { TIERS_CHECKED_ON } from "@/data/tiers";
import type { EngineData, ModelPrice, Provider, Tier } from "@/data/types";
import { buildPrompt, catalogueFor } from "@/intake/prompt";
import { intakeOutputSchema } from "@/intake/schema";
import { TASKS, type TaskType } from "@/schema/workload";

// Pure text builders for PRICING_SOURCES.md, MODEL_TIERS.md and PROMPTS.md. The
// files are written by `npm run gen:docs` (gen-docs.test.ts with `-u`), never by hand.

const PROVIDERS: [Provider, string][] = [
  ["openai", "OpenAI"],
  ["anthropic", "Anthropic"],
  ["google", "Google"],
  ["mistral", "Mistral"],
  ["deepseek", "DeepSeek"],
  ["open_weight", "Open-weight (hosted on Together)"],
];

const TASK_LABEL: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification and extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG and Q&A",
  agentic: "Agentic and multi-step",
};

const TIER_LABEL: Record<Tier, string> = {
  A: "A",
  B: "B",
  C: "C",
  none: "Not recommended",
};

// 2 → "$2.00", 0.0125 → "$0.0125": at least two decimals, no float noise.
export function money(usd: number): string {
  const [whole, frac = ""] = usd.toFixed(6).replace(/0+$/, "").split(".");
  return `$${whole}.${frac.padEnd(2, "0")}`;
}

// 0.15 → "15%", 0.125 → "12.5%".
const percent = (share: number) => `${Number((share * 100).toFixed(1))}%`;

const code = (id: string) => `\`${id}\``;
const cite = (url: string, m: ModelPrice) =>
  `— ${url} — checked ${m.checkedOn}`;
// The long-prompt band, cache minimum and context window were read on their
// own date, after the prices.
const citeLimits = (url: string | undefined, m: ModelPrice) =>
  `— ${url ?? m.sourceUrl} — checked ${m.limitsCheckedOn ?? m.checkedOn}`;
const tokens = (n: number) => n.toLocaleString("en");

// The caching line keeps the grading brief's exact shape; kind, lifetime and
// a missing write premium go on a separate details line.
function cachingLines(m: ModelPrice): string[] {
  const c = m.caching;
  if (c.kind === "none") return ["- Prompt caching: not available"];
  // The engine reads the same fallbacks; the data tests guarantee both fields.
  const write = c.writePerM ?? m.inputPerM;
  const read = c.readPerM ?? m.inputPerM;
  const how = c.kind === "automatic" ? "automatic" : "needs a code change";
  const premium = write === m.inputPerM ? "; no write premium" : "";
  const lines = [
    `- Prompt caching: write ${money(write)} / read ${money(read)} per 1M tokens ${cite(c.sourceUrl ?? m.sourceUrl, m)}`,
    `- Caching details: ${how}; cache lifetime ${c.ttlSeconds ?? 0} s${c.ttlAssumed ? ", assumed (none is published)" : ""}${premium}`,
  ];
  if (c.minPrefixTokens !== undefined) {
    const how = c.minPrefixAssumed
      ? ", assumed (none is published)"
      : c.minPrefixOf === "unclear"
        ? ", worded both per request and per prefix"
        : c.minPrefixOf === "request"
          ? ", counted on the whole request"
          : "";
    lines.push(
      `- Minimum cacheable prefix: ${tokens(c.minPrefixTokens)} tokens${how} ${citeLimits(c.minPrefixSourceUrl, m)}`,
    );
  }
  if (c.withBatch !== undefined)
    lines.push(
      `- Caching on batched requests: ${WITH_BATCH[c.withBatch]} ${citeLimits(c.withBatchSourceUrl, m)}`,
    );
  return lines;
}

const WITH_BATCH = {
  combines: "the two discounts combine",
  cache_full_price:
    "cached input costs the same in a batch as outside it, so only the rest is discounted",
  unstated: "not stated",
  separate: "the two discounts do not combine",
};

function limitLines(m: ModelPrice): string[] {
  const lines: string[] = [];
  const band = m.longPrompt;
  if (band)
    lines.push(
      `- Long-prompt price band: above ${tokens(band.above)} input tokens a request; the whole request then pays input ${money(m.inputPerM * band.inputX)} / output ${money(m.outputPerM * band.outputX)} per 1M tokens (cache prices × ${band.inputX}) — ${band.sourceUrl} — checked ${band.checkedOn}`,
    );
  if (m.contextWindow !== undefined) {
    const label = m.contextIsInputLimit
      ? " (published as the input token limit)"
      : m.contextPublishedAs
        ? ` (published as "${m.contextPublishedAs}", rounded)`
        : "";
    lines.push(
      `- Context window: ${tokens(m.contextWindow)} tokens${label} ${citeLimits(m.contextSourceUrl, m)}`,
    );
  }
  if (m.maxInputTokens !== undefined)
    lines.push(
      `- Maximum input: ${tokens(m.maxInputTokens)} tokens ${citeLimits(m.maxInputSourceUrl, m)}`,
    );
  return lines;
}

function batchLine(m: ModelPrice): string {
  if (m.batchDiscount === null) return "- Batch: not available";
  return `- Batch: ${percent(m.batchDiscount)} off ${cite(m.batchSourceUrl ?? m.sourceUrl, m)}`;
}

function offPeakLines({ offPeak: o }: ModelPrice): string[] {
  if (!o) return [];
  return [
    `- Off-peak: ${o.hours} of every ${o.ofHours} hours cost ${percent(o.priceX)} of the prices above — ${o.sourceUrl} — checked ${o.checkedOn}`,
  ];
}

function modelBlock(m: ModelPrice): string {
  const older =
    m.role === "legacy"
      ? " (older model)"
      : m.role === "other"
        ? " (not rated)"
        : "";
  const lines = [
    `- ${m.name} (${code(m.id)}): input ${money(m.inputPerM)} / output ${money(m.outputPerM)} per 1M tokens ${cite(m.sourceUrl, m)}`,
    ...cachingLines(m),
    batchLine(m),
    ...offPeakLines(m),
    ...limitLines(m),
  ];
  if (m.retiresOn) lines.push(`- Shutdown date: ${m.retiresOn}`);
  if (m.retired) lines.push(`- Retired: ${m.retired}`);
  if (m.priceChange) lines.push(`- Price change: ${m.priceChange}`);
  if (m.note) lines.push(`- Note: ${m.note}`);
  return `### ${m.name}${older}\n\n${lines.join("\n")}`;
}

export function pricingSourcesMd(data: EngineData): string {
  const { id, models } = data.snapshot;
  const list = (xs: string[]) => new Intl.ListFormat("en").format(xs);
  const names = (f: (m: ModelPrice) => boolean | undefined) =>
    list(models.filter(f).map((m) => m.name));
  const providers = (f: (m: ModelPrice) => boolean) =>
    list(
      PROVIDERS.filter(([p]) =>
        models.some((m) => m.provider === p && f(m)),
      ).map(([, heading]) => heading),
    );
  const published = models
    .filter((m) => !m.caching.minPrefixAssumed)
    .flatMap((m) => m.caching.minPrefixTokens ?? []);
  const sections = PROVIDERS.map(([provider, heading]) =>
    [
      `## ${heading}`,
      ...models.filter((m) => m.provider === provider).map(modelBlock),
    ].join("\n\n"),
  );
  return `${[
    "# Pricing sources",
    `Every price the engine uses is listed below with the official page it was read from and the date it was read. All prices are US dollars per 1M tokens. This file is generated from \`src/data/snapshots/${id}.ts\`: change the data, not this file, then run \`npm run gen:docs\`.`,
    ...sections,
    [
      "## Assumptions\n",
      `- Meterline committed-capacity discount: Meterline's discount is assumed to be a flat ${percent(data.meterlineDiscount)} off list price.`,
      "- Prices are each provider's standard real-time rate. Where a provider charges more above a prompt length, the model's Long-prompt price band line gives the threshold and the higher prices: a line whose input tokens per request are past the threshold pays them on the whole request, batch and cache discounts applied to them, whether the model is the current one, the recommended one, the routing target or a listed option. The report says so when it is the current or recommended model.",
      `- Off-peak prices (${names((m) => m.offPeak !== undefined)}). Peak is 01:00 to 04:00 and 06:00 to 10:00 UTC, Monday to Friday: 35 of 168 hours. Today's reading assumes traffic spread evenly over the week and multiplies every price by 1 − (133 ÷ 168) × (1 − 0.5) = 0.6042; a change is priced at the peak rate, except where a DeepSeek model replaces a DeepSeek model, which is read as today's bill is. Chinese public holidays are also off-peak and are not counted.`,
      "- A line whose requests do not fit today's model (its context window, or its maximum input where the page gives one) is refused: the form asks for a correction, and the server stores no report with such a line, so no stored report contains one. No model is recommended, routed to or listed for requests it does not fit.",
      "- Where a provider does not publish a value or words it two ways, today's bill is priced at its lowest reading and every alternative at a cautious reading, not a worst case. One exception, taken point by point: the recommended model, from today's provider and host, at input and output list prices no higher than today's model's and on today's switches, gets today's reading of the cache lifetime, the cache minimum, cache prices on batched requests and off-peak hours where that same point is open, or documented to apply, for today's model too, so that one unknown is not read two ways; its own published figures always stand. A share routed to any model other than today's stays cautious. So an open value never makes today's bill look higher than its lowest reading, but an alternative can still turn out dearer than shown if a provider's real cache minimum is above 1,024 tokens or its cache lives under five minutes. Requests that stay on today's model with today's switches are priced at today's reading at their own, smaller volume, so where a cache lifetime is published they can cost more a request than today. Where none is published they keep a hit rate of 1 at any volume, although fewer requests may really hit the cache less often. So when part of such a line is routed away, the saving shown for that line can be high by up to about 5% of the caching discount today's bill gets on that line, a bound that holds because the engine routes at most 40% of a line away (the routing shares are in `src/data/defaults.ts`). The error is largest when the line sends about two to three requests in one real cache lifetime, and below about 1.1 to 1.3 requests the saving is understated instead. An option listed for such a line that routes the easy share to today's model can overstate its saving over today's bill by up to about 7% of the same discount. The readings are below.",
      `- Minimum cacheable prefix. A prefix shorter than the minimum gets no caching. Where none is published (${names((m) => m.caching.minPrefixAssumed)}), today's setup has no minimum and an alternative takes 1,024 tokens, OpenAI's published minimum for its current models and within the ${tokens(Math.min(...published))} to ${tokens(Math.max(...published))} tokens the other providers publish. Where the page words it both per request and per prefix (${providers((m) => m.caching.minPrefixOf === "unclear")}), today's setup counts the whole request's input tokens and an alternative counts only the prefix.`,
      `- Cache lifetime. Where no fixed lifetime is published (${names((m) => m.caching.ttlAssumed)}), today's setup counts every request as a cache hit and an alternative takes 300 s, the shortest lifetime any provider documents.`,
      "- Caching on batched requests. Today's setup gets cache prices on its batched requests where the provider documents that the two discounts combine or does not say, never where it says they do not; each model's line above gives which. Where the cached price is the same in batch, the cached part is not halved. An alternative does not, with one exception: a recommended model from today's provider and host, at list prices no higher and on today's switches, gets them where its page says the discounts combine (or neither model's page says) and today's model gets them too.",
    ].join("\n"),
  ].join("\n\n")}\n`;
}

const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
const table = (head: string[], rows: string[][]) =>
  [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");

function modelLabel(data: EngineData, id: string): string {
  const name = data.snapshot.models.find((m) => m.id === id)?.name ?? id;
  return `${name} (${code(id)})`;
}

function tierTables(data: EngineData): string {
  return TASKS.map((task) => {
    const rows = data.tiers
      .filter((t) => t.task === task)
      .map((t) => [
        modelLabel(data, t.modelId),
        TIER_LABEL[t.tier],
        t.judgment ? "yes" : "",
        `[${new URL(t.sourceUrl).hostname}](${t.sourceUrl})`,
        (t.note ?? "").replaceAll("|", "\\|"),
      ]);
    const head = ["Model", "Tier", "Judgment", "Source", "Why"];
    return `### ${TASK_LABEL[task]}\n\n${table(head, rows)}`;
  }).join("\n\n");
}

function countsTable(data: EngineData): string {
  const tiers: Tier[] = ["A", "B", "C", "none"];
  const rows = TASKS.map((task) => [
    TASK_LABEL[task],
    ...tiers.map((tier) =>
      String(
        data.tiers.filter((t) => t.task === task && t.tier === tier).length,
      ),
    ),
  ]);
  return table(["Task", ...tiers.map((t) => TIER_LABEL[t])], rows);
}

function routingTable(data: EngineData): string {
  const rows = TASKS.map((task) => [
    TASK_LABEL[task],
    percent(data.routingEasyShare[task]),
  ]);
  const url = data.routingSourceUrl;
  return `${table(["Task", "Easy share"], rows)}\n\nSource: [${new URL(url).hostname}](${url})`;
}

// Inserted text is taken literally ($ and {{ included). An unknown placeholder
// is left in place, so the no-`{{` test catches it.
const fill = (template: string, fills: Record<string, string>) =>
  template.replace(
    /\{\{(\w+)\}\}/g,
    (match, key: string) => fills[key] ?? match,
  );

export function modelTiersMd(data: EngineData, template: string): string {
  return fill(template, {
    SNAPSHOT_DATE: data.snapshot.id,
    TIERS_CHECKED_ON,
    TIER_TABLES: tierTables(data),
    COUNTS_TABLE: countsTable(data),
    ROUTING_TABLE: routingTable(data),
  });
}

// Passed in because they live outside the engine data; call.ts is server-only.
type PromptFacts = {
  model: string;
  sampleCount: number;
  maxOutputTokens: number;
  maxInputTokens: number;
};

export function promptsMd(
  data: EngineData,
  template: string,
  facts: PromptFacts,
): string {
  return fill(template, {
    MODEL: facts.model,
    SAMPLE_COUNT: String(facts.sampleCount),
    MODEL_COUNT: String(data.snapshot.models.length),
    MAX_OUTPUT_TOKENS: tokens(facts.maxOutputTokens),
    MAX_INPUT_TOKENS: tokens(facts.maxInputTokens),
    SCHEMA: JSON.stringify(z.toJSONSchema(intakeOutputSchema), null, 2),
    PROMPT: buildPrompt(catalogueFor(data.snapshot)),
  });
}
