import { existsSync, readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { engineData } from "@/data";
import { buildPrompt, catalogueFor } from "@/intake/prompt";
import { TASKS } from "@/schema/workload";
import { modelTiersMd, money, pricingSourcesMd, promptsMd } from "./gen-docs";

// `server-only` is resolved by Next.js itself and is not installed as a
// package.
vi.mock("server-only", () => ({}));
const { MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS } = await import("@/intake/call");

// `npm run gen:docs` runs this file with `-u`, which rewrites the three root
// files; a plain `npm test` fails if any differs from what the data gives.

const read = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8");
const template = read("templates/model-tiers.md");
const pricing = pricingSourcesMd(engineData);
const tiers = modelTiersMd(engineData, template);
const prompts = promptsMd(engineData, read("templates/prompts.md"), {
  model: read("../.env.example").match(/^INTAKE_MODEL=(.+)$/m)?.[1] ?? "",
  sampleCount: JSON.parse(read("intake-samples.json")).length,
  maxOutputTokens: MAX_OUTPUT_TOKENS,
  maxInputTokens: MAX_INPUT_TOKENS,
});
const prompt = buildPrompt(catalogueFor(engineData.snapshot));

test("money: a dollar sign, at least two decimals, no trailing zeros beyond", () => {
  expect(money(2)).toBe("$2.00");
  expect(money(0.1)).toBe("$0.10");
  expect(money(12.5)).toBe("$12.50");
  expect(money(0.025)).toBe("$0.025");
  expect(money(0.0125)).toBe("$0.0125");
});

// The grading brief's two line shapes, exactly, from column 0.
const MODEL_LINE =
  /^- .+ \(`[^`]+`\): input \$[\d.]+ \/ output \$[\d.]+ per 1M tokens — https:\/\/\S+ — checked \d{4}-\d{2}-\d{2}$/;
const CACHING_LINE =
  /^- Prompt caching: write \$[\d.]+ \/ read \$[\d.]+ per 1M tokens — https:\/\/\S+ — checked \d{4}-\d{2}-\d{2}$/;
const linesOf = (text: string, re: RegExp) =>
  text.split("\n").filter((l) => re.test(l));

test("PRICING_SOURCES.md has one model line per snapshot model, in the fixed shape", () => {
  const lines = linesOf(pricing, MODEL_LINE);
  expect(lines).toHaveLength(engineData.snapshot.models.length);
  for (const m of engineData.snapshot.models) {
    const mine = lines.filter((l) => l.includes(`(\`${m.id}\`): input`));
    expect(mine, m.id).toHaveLength(1);
    expect(mine[0]).toContain(
      `: input ${money(m.inputPerM)} / output ${money(m.outputPerM)} per 1M tokens`,
    );
    expect(mine[0].split(" — ").slice(-2)).toEqual([
      m.sourceUrl,
      `checked ${m.checkedOn}`,
    ]);
  }
});

test("each model with caching has one caching line in the fixed shape, in its own block", () => {
  const { models } = engineData.snapshot;
  const cached = models.filter((m) => m.caching.kind !== "none");
  expect(linesOf(pricing, CACHING_LINE)).toHaveLength(cached.length);
  expect(linesOf(pricing, /^- Prompt caching: not available$/)).toHaveLength(
    models.length - cached.length,
  );
  const blocks = pricing.split("\n### ");
  for (const m of cached) {
    const block = blocks.find((b) => b.includes(`(\`${m.id}\`): input`)) ?? "";
    expect(linesOf(block, CACHING_LINE), m.id).toHaveLength(1);
  }
});

test("each model's block shows its cache minimum, long-prompt band and context window with their source and date", () => {
  const blocks = pricing.split("\n### ");
  const n = (x: number) => x.toLocaleString("en");
  for (const m of engineData.snapshot.models) {
    const block = blocks.find((b) => b.includes(`(\`${m.id}\`): input`)) ?? "";
    const date = `checked ${m.limitsCheckedOn}`;
    const c = m.caching;
    const min = linesOf(block, /^- Minimum cacheable prefix: /);
    expect(min, m.id).toEqual(
      c.minPrefixTokens === undefined
        ? []
        : [
            `- Minimum cacheable prefix: ${n(c.minPrefixTokens)} tokens${c.minPrefixAssumed ? ", assumed (none is published)" : c.minPrefixOf === "unclear" ? ", worded both per request and per prefix" : ""} — ${c.minPrefixSourceUrl} — ${date}`,
          ],
    );
    expect(linesOf(block, /^- Long-prompt price band: /), m.id).toEqual(
      m.longPrompt === undefined
        ? []
        : [
            `- Long-prompt price band: above ${n(m.longPrompt.above)} input tokens a request; the whole request then pays input ${money(m.inputPerM * m.longPrompt.inputX)} / output ${money(m.outputPerM * m.longPrompt.outputX)} per 1M tokens (cache prices × ${m.longPrompt.inputX}) — ${m.longPrompt.sourceUrl} — checked ${m.longPrompt.checkedOn}`,
          ],
    );
    const label = m.contextIsInputLimit
      ? " (published as the input token limit)"
      : m.contextPublishedAs
        ? ` (published as "${m.contextPublishedAs}", rounded)`
        : "";
    expect(linesOf(block, /^- Context window: /), m.id).toEqual(
      m.contextWindow === undefined
        ? []
        : [
            `- Context window: ${n(m.contextWindow)} tokens${label} — ${m.contextSourceUrl} — ${date}`,
          ],
    );
    expect(linesOf(block, /^- Maximum input: /), m.id).toEqual(
      m.maxInputTokens === undefined
        ? []
        : [
            `- Maximum input: ${n(m.maxInputTokens)} tokens — ${m.maxInputSourceUrl} — ${date}`,
          ],
    );
    expect(linesOf(block, /^- Caching on batched requests: /), m.id).toEqual(
      c.withBatch === undefined
        ? []
        : [
            `- Caching on batched requests: ${{ combines: "the two discounts combine", unstated: "not stated", separate: "the two discounts do not combine", cache_full_price: "cached input costs the same in a batch as outside it, so only the rest is discounted" }[c.withBatch]} — ${c.withBatchSourceUrl} — ${date}`,
          ],
    );
  }
});

test("Assumptions names every model whose cache minimum or lifetime is assumed, and states the rule", () => {
  const assumptions = pricing.slice(pricing.indexOf("## Assumptions"));
  const { models } = engineData.snapshot;
  for (const assumed of [
    models.filter((m) => m.caching.minPrefixAssumed),
    models.filter((m) => m.caching.ttlAssumed),
  ]) {
    expect(assumed.length).toBeGreaterThan(0);
    for (const m of assumed) expect(assumptions, m.id).toContain(m.name);
  }
  expect(assumptions).toContain("1,024 tokens");
  expect(assumptions).toContain(
    "So an open value never makes today's bill look higher than its lowest reading, but an alternative can still turn out dearer than shown",
  );
  expect(assumptions).not.toMatch(/never raise/);
  expect(assumptions).not.toMatch(/keep today's price/);
  expect(assumptions).toContain(
    "the saving shown for that line can be high by up to about 5% of the caching discount today's bill gets on that line, a bound that holds because the engine routes at most 40% of a line away",
  );
  expect(assumptions).toContain(
    "about two to three requests in one real cache lifetime",
  );
  expect(assumptions).toContain("by up to about 7% of the same discount");
  expect(assumptions).not.toMatch(/what caching could save/);
  // The 5% bound is s(1 − s)^(2/s − 1) at the largest routed share s.
  expect(Math.max(...Object.values(engineData.routingEasyShare))).toBe(0.4);
  expect(assumptions).not.toMatch(/understates caching savings/);
});

test("PRICING_SOURCES.md has the six provider headings in order, then Assumptions", () => {
  expect(pricing.match(/^## .+$/gm)).toEqual([
    "## OpenAI",
    "## Anthropic",
    "## Google",
    "## Mistral",
    "## DeepSeek",
    "## Open-weight (hosted on Together)",
    "## Assumptions",
  ]);
});

// A tier row starts with the model cell, "Name (`id`)", then the tier.
const TIER_ROW = /^\| [^|]+ \(`[^`]+`\) \| (A|B|C|Not recommended) \|/;

test("MODEL_TIERS.md has one row per tier entry, task by task in data order", () => {
  const rows = tiers.split("\n").filter((l) => TIER_ROW.test(l));
  const entries = TASKS.flatMap((task) =>
    engineData.tiers.filter((t) => t.task === task),
  );
  expect(rows).toHaveLength(132);
  entries.forEach((t, i) => {
    const at = `${t.modelId} ${t.task}`;
    expect(rows[i], at).toContain(`\`${t.modelId}\``);
    expect(rows[i], at).toContain(
      `| ${t.tier === "none" ? "Not recommended" : t.tier} |`,
    );
    expect(rows[i], at).toContain(t.note?.replaceAll("|", "\\|"));
  });
});

test("MODEL_TIERS.md and PROMPTS.md leave no placeholder unfilled", () => {
  expect(tiers).not.toContain("{{");
  expect(prompts).not.toContain("{{");
});

test("PROMPTS.md holds the exact prompt, which cannot end its code fence early", () => {
  expect(prompts).toContain(`\n\`\`\`\`text\n${prompt}\n\`\`\`\`\n`);
  expect(prompt).not.toContain("````");
  expect(prompt).not.toMatch(/[ \t]$/m);
});

test("a | in a note is escaped so it cannot split the table row", () => {
  const [first] = engineData.tiers;
  const md = modelTiersMd(
    { ...engineData, tiers: [{ ...first, note: "a | b" }] },
    template,
  );
  expect(md).toContain("a \\| b");
});

test("each file ends with one newline and has no trailing whitespace", () => {
  for (const text of [pricing, tiers, prompts]) {
    expect(text).toMatch(/[^\n]\n$/);
    expect(text).not.toMatch(/[ \t]$/m);
  }
});

// Outside CI, toMatchFileSnapshot writes a missing file and passes; checking
// first makes a deleted file fail instead.
const exists = (file: string) => existsSync(new URL(file, import.meta.url));

test("PRICING_SOURCES.md matches the data", async () => {
  expect(exists("../PRICING_SOURCES.md")).toBe(true);
  await expect(pricing).toMatchFileSnapshot("../PRICING_SOURCES.md");
});

test("MODEL_TIERS.md matches the data and the template", async () => {
  expect(exists("../MODEL_TIERS.md")).toBe(true);
  await expect(tiers).toMatchFileSnapshot("../MODEL_TIERS.md");
});

test("PROMPTS.md matches the code and the template", async () => {
  expect(exists("../PROMPTS.md")).toBe(true);
  await expect(prompts).toMatchFileSnapshot("../PROMPTS.md");
});
