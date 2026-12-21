import type { EngineData, ModelPrice, Provider, Tier } from "@/data/types";
import { TASKS, type TaskType } from "@/schema/workload";

// Pure text builders for PRICING_SOURCES.md and MODEL_TIERS.md. The files are
// written by `npm run gen:docs` (gen-docs.test.ts with `-u`), never by hand.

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

function cachingLine(m: ModelPrice): string {
  const c = m.caching;
  const label = `- Prompt caching (${code(m.id)})`;
  if (c.kind === "none") return `${label}: not available`;
  const writePerM = c.writePerM ?? m.inputPerM;
  const write =
    writePerM === m.inputPerM
      ? `${money(writePerM)} (no premium)`
      : money(writePerM);
  const how = c.kind === "automatic" ? "automatic" : "needs a code change";
  // The engine reads the same fallbacks; the data tests guarantee both fields.
  const read = money(c.readPerM ?? m.inputPerM);
  return `${label}: write ${write} / read ${read} per 1M tokens; ${how}; cache lifetime ${c.ttlSeconds ?? 0} s ${cite(c.sourceUrl ?? m.sourceUrl, m)}`;
}

function batchLine(m: ModelPrice): string {
  const label = `- Batch (${code(m.id)})`;
  if (m.batchDiscount === null) return `${label}: not available`;
  return `${label}: ${percent(m.batchDiscount)} off ${cite(m.batchSourceUrl ?? m.sourceUrl, m)}`;
}

function modelLines(m: ModelPrice): string[] {
  const older = m.role === "legacy" ? ", older model" : "";
  const lines = [
    `- ${m.name} (${code(m.id)}${older}): input ${money(m.inputPerM)} / output ${money(m.outputPerM)} per 1M tokens ${cite(m.sourceUrl, m)}`,
    cachingLine(m),
    batchLine(m),
  ];
  if (m.retiresOn)
    lines.push(`- Shutdown date (${code(m.id)}): ${m.retiresOn}`);
  if (m.note) lines.push(`- Note (${code(m.id)}): ${m.note}`);
  return lines;
}

export function pricingSourcesMd(data: EngineData): string {
  const { id, models } = data.snapshot;
  const sections = PROVIDERS.map(([provider, heading]) =>
    [
      `## ${heading}`,
      ...models.filter((m) => m.provider === provider).flatMap(modelLines),
    ].join("\n"),
  );
  return `${[
    "# Pricing sources",
    `Every price the engine uses is listed below with the official page it was read from and the date it was read. All prices are US dollars per 1M tokens. This file is generated from \`src/data/snapshots/${id}.ts\`: change the data, not this file, then run \`npm run gen:docs\`.`,
    ...sections,
    [
      "## Assumptions",
      `- Meterline committed-capacity discount: a flat ${percent(data.meterlineDiscount)}. This is an assumption stated in the project brief, not a published price.`,
      "- Prices are each provider's standard real-time rate at the base prompt-size band. Some providers charge more above a prompt-size threshold; where the data records this, the model's Note says so. The engine always uses the base rate.",
      "- Where a provider does not publish a cache lifetime, the engine takes it as 300 s, the shortest lifetime any provider documents. A shorter lifetime means fewer cache hits, so this understates caching savings rather than overstating them.",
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

export function modelTiersMd(data: EngineData, template: string): string {
  const fills: Record<string, string> = {
    SNAPSHOT_DATE: data.snapshot.id,
    TIER_TABLES: tierTables(data),
    COUNTS_TABLE: countsTable(data),
    ROUTING_TABLE: routingTable(data),
  };
  // An unknown placeholder is left in place, so the no-`{{` test catches it.
  return template.replace(
    /\{\{(\w+)\}\}/g,
    (match, key: string) => fills[key] ?? match,
  );
}
