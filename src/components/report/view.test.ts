import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { engineData } from "@/data";
import type { EngineData, ModelPrice } from "@/data/types";
import type { Totals } from "@/engine";
import { type EngineResult, flagsFor, runEngine } from "@/engine";
import { fixtureData } from "@/engine/fixture";
import { candidates } from "@/engine/select";
import {
  QUALITIES,
  TASKS,
  type Workload,
  type WorkloadLine,
} from "@/schema/workload";
import { EfficientBlock } from "./HonestBlocks";
import { Report } from "./Report";
import { Summary } from "./Summary";
import {
  changeComing,
  figureSize,
  formulas,
  hasLeverSavings,
  headline,
  inputFor,
  leadFormFor,
  leverCut,
  lineTitle,
  meterlineCase,
  modelName,
  modelNamesFrom,
  sourceLink,
  standing,
  verdict,
  waterfallBars,
} from "./view";

const line = (o: Partial<WorkloadLine>): WorkloadLine => ({
  id: "a",
  label: "",
  modelId: "gpt-4o",
  requestsPerMonth: 200_000,
  inputTokens: 800,
  outputTokens: 50,
  task: "classification",
  quality: "cheapest",
  cachedPrefixShare: 0.6,
  batchableShare: 1,
  usesCaching: false,
  usesBatch: false,
  ...o,
});
// Line a asks for "cheapest that works", line b for "good enough".
const mixedWorkload: Workload = {
  lines: [
    line({}),
    line({
      id: "b",
      modelId: "claude-opus-5-5",
      requestsPerMonth: 40_000,
      inputTokens: 6_000,
      outputTokens: 500,
      task: "chat",
      quality: "good_enough",
      cachedPrefixShare: 0.7,
      batchableShare: 0,
    }),
  ],
};
const mixed = runEngine(mixedWorkload, engineData);
// The mixed result with its grade, flags, and savings replaced.
const graded = (
  letter: EngineResult["grade"]["letter"],
  score: number,
  efficient: boolean,
  monthlySavings: number,
): EngineResult => ({
  ...mixed,
  // Line a runs GPT-4o, which is shutting down: here it runs a model that is
  // not, so these cases are about the state's own words.
  lines: mixed.lines.map((l, i) =>
    i === 0 ? { ...l, currentModelId: "gpt-6.2-sol" } : l,
  ),
  grade: { ...mixed.grade, letter, score },
  flags: { efficient, meterlineProminent: false },
  totals: { ...mixed.totals, monthlySavings },
});

test("standing: four states from the letter, the stakes, and the flags", () => {
  expect(standing(graded("A", 99, true, 12))).toBe("efficient");
  expect(standing(graded("A", 90, true, 1500))).toBe("nearly");
  expect(standing(graded("A", 95, true, 50))).toBe("nearly");
  expect(standing(graded("B", 80, true, 30))).toBe("small-stakes");
  expect(standing(graded("F", 9, true, 12))).toBe("small-stakes");
  expect(standing(graded("B", 80, false, 400))).toBe("savings");
});

// The result with routing kept on the given lines only.
const routedOn = (r: EngineResult, lines: number[]): EngineResult => ({
  ...r,
  lines: r.lines.map((l, i) =>
    lines.includes(i)
      ? { ...l, routedModelId: "gpt-6-luna", routedShare: 0.3 }
      : { ...l, routedModelId: null, routedShare: 0 },
  ),
});
const SHORT =
  "without moving any request to a model below the quality you asked for.";
const LONG =
  "without moving any request to a model below the quality you asked for, apart from easy requests that routing sends to a cheaper one.";

test("verdict: one sentence per state", () => {
  const v = (r: EngineResult) => verdict(r, mixedWorkload);
  expect(v(graded("A", 99, true, 12))).toBe(
    "Already efficient: there is nothing meaningful left to fix yourself.",
  );
  expect(v(graded("A", 90, true, 1500))).toBe(
    "Nearly efficient: about 10% of this spend, $1,500/month, is still left to save.",
  );
  expect(v(graded("B", 80, true, 30))).toBe(
    "This setup could cost about 20% less, but only $30.00/month is at stake, so it is not worth your time yet.",
  );
  expect(v(routedOn(graded("F", 9, false, 1589.48), []))).toBe(
    `About 91% of this spend can go ${SHORT}`,
  );
});

// Routing sends a line's easy share to the model rated "cheapest that works"
// or better that costs least (engine/run.ts). That can be below a "good
// enough" line's bar, never below a "cheapest that works" line's, and a
// "frontier" line never routes.
test("verdict: the routing exception only when a line that routes asks for more than cheapest", () => {
  const savings = graded("F", 9, false, 1589.48);
  expect(verdict(routedOn(savings, [0]), mixedWorkload)).toBe(
    `About 91% of this spend can go ${SHORT}`,
  );
  expect(verdict(routedOn(savings, [1]), mixedWorkload)).toBe(
    `About 91% of this spend can go ${LONG}`,
  );
  expect(verdict(routedOn(savings, [0, 1]), mixedWorkload)).toBe(
    `About 91% of this spend can go ${LONG}`,
  );
  // A line whose input cannot be found gets the weaker claim.
  expect(verdict(routedOn(savings, [0]), { lines: [] })).toBe(
    `About 91% of this spend can go ${LONG}`,
  );
});

test("verdict: an older model moving to its own newer version is said", () => {
  const savings = graded("F", 9, false, 1589.48);
  const upgraded = (r: EngineResult): EngineResult => ({
    ...r,
    lines: r.lines.map((l, i) => (i === 0 ? { ...l, newerVersion: true } : l)),
  });
  expect(verdict(upgraded(routedOn(savings, [])), mixedWorkload)).toBe(
    `About 91% of this spend can go ${SHORT.slice(0, -1)}, apart from an older model moving to its own newer version.`,
  );
  expect(verdict(upgraded(routedOn(savings, [1])), mixedWorkload)).toBe(
    `About 91% of this spend can go ${SHORT.slice(0, -1)}, apart from an older model moving to its own newer version and easy requests that routing sends to a cheaper one.`,
  );
});

test("verdict: a rounded 0% with money still left says under 1%", () => {
  const v = (r: EngineResult) => verdict(routedOn(r, []), mixedWorkload);
  expect(v(graded("A", 100, true, 60))).toBe(
    "Nearly efficient: under 1% of this spend, $60.00/month, is still left to save.",
  );
  // The two below cannot reach a score of 100 in practice (they need a grade
  // below A); the guard covers them anyway.
  expect(v(graded("B", 100, true, 12))).toBe(
    "This setup could cost under 1% less, but only $12.00/month is at stake, so it is not worth your time yet.",
  );
  expect(v(graded("B", 100, false, 400))).toBe(
    `Under 1% of this spend can go ${SHORT}`,
  );
});

// What the "savings" sentence rests on, checked against the real engine for
// every model, task and quality: a request moves only to a model that meets
// the line's quality (or stays on today's model), except the routed share of
// a line that is not "cheapest that works"; a frontier line never routes.
// Each branch counts the lines it checked and must check some, so none can
// pass by never running.
const NO_LOWER =
  "verdict: the engine moves no request below the line's quality but as the sentence says";
// Every model × task × quality: seconds on a busy machine.
test(NO_LOWER, { timeout: 60_000 }, () => {
  const seen = {
    switched: 0,
    frontier: 0,
    routed: 0,
    routedGoodEnough: 0,
    newer: 0,
  };
  for (const m of engineData.snapshot.models)
    for (const task of TASKS)
      for (const quality of QUALITIES) {
        const input = line({
          modelId: m.id,
          task,
          quality,
          requestsPerMonth: 1_000_000,
        });
        const [r] = runEngine({ lines: [input] }, engineData).lines;
        if (!r) throw new Error("no line");
        // A switch goes only to a model the engine's own list says meets
        // the line's quality.
        if (r.recommendedModelId !== m.id) {
          seen.switched++;
          const meets = candidates(input, engineData).includes(
            r.recommendedModelId,
          );
          if (r.newerVersion) seen.newer++;
          expect(meets, `${m.id} ${task} ${quality}`).toBe(!r.newerVersion);
        } else expect(r.newerVersion).toBeUndefined();
        if (quality === "frontier") {
          seen.frontier++;
          expect(r.routedModelId).toBeNull();
        }
        // Routing goes only to a model rated "cheapest that works" or
        // better: exactly the models a "cheapest that works" line accepts,
        // so on such a line no routed request drops below its bar.
        if (r.routedModelId !== null) {
          seen.routed++;
          if (quality === "good_enough") seen.routedGoodEnough++;
          expect(
            candidates({ ...input, quality: "cheapest" }, engineData),
          ).toContain(r.routedModelId);
        }
      }
  for (const n of Object.values(seen)) expect(n).toBeGreaterThan(0);
});

test("meterlineCase: why Meterline is prominent, from the engine's flags", () => {
  const withTotals = (
    letter: EngineResult["grade"]["letter"],
    monthlySavings: number,
    meterlineSaving: number,
  ): EngineResult => {
    const totals = { ...mixed.totals, monthlySavings, meterlineSaving };
    return {
      ...mixed,
      grade: { ...mixed.grade, letter },
      totals,
      flags: flagsFor(totals, letter),
    };
  };
  expect(meterlineCase(withTotals("C", 1000.01, 30))).toBe("savings");
  expect(meterlineCase(withTotals("A", 4000, 1236))).toBe("savings");
  // Committed capacity is "the lever left" only when little is left to fix.
  expect(meterlineCase(withTotals("A", 600, 1236))).toBe("capacity");
  expect(meterlineCase(withTotals("A", 12, 1000.01))).toBe("capacity");
  // A lower grade still has changes to make, so the savings copy applies.
  expect(meterlineCase(withTotals("B", 600, 1236))).toBe("savings");
  expect(meterlineCase(withTotals("C", 1000, 1000))).toBe("quiet");
  expect(meterlineCase(withTotals("A", 12, 2.47))).toBe("quiet");
});

// The lead form under the report matches the links in it: the efficient
// block's "Tell me when prices drop" (price alert) and the Meterline block's
// "Book a call" (the call checkbox).
test("leadFormFor: the form's variant and call offer follow the blocks shown", () => {
  const prominent = (r: EngineResult): EngineResult => ({
    ...r,
    flags: { ...r.flags, meterlineProminent: true },
    totals: { ...r.totals, meterlineSaving: 1236 },
  });
  // Savings to make, Meterline quiet: email the report, no call.
  expect(leadFormFor(graded("B", 80, false, 400))).toEqual({
    variant: "save_report",
    offerCall: false,
  });
  // Efficient block shown: the price-drop signup.
  expect(leadFormFor(graded("A", 99, true, 12))).toEqual({
    variant: "price_alert",
    offerCall: false,
    standing: "efficient",
  });
  expect(leadFormFor(graded("B", 80, true, 30))).toEqual({
    variant: "price_alert",
    offerCall: false,
    standing: "small-stakes",
  });
  // Meterline block with its button: the call checkbox too.
  expect(leadFormFor(prominent(graded("B", 80, false, 4000)))).toEqual({
    variant: "save_report",
    offerCall: true,
  });
  expect(leadFormFor(prominent(graded("A", 99, true, 12)))).toEqual({
    variant: "price_alert",
    offerCall: true,
    standing: "efficient",
  });
});

test("headline: the saving leads from $50/month; below that, today's spend", () => {
  const totals = (monthlySavings: number): Totals => ({
    ...mixed.totals,
    current: 1740,
    optimised: 1740 - monthlySavings,
    monthlySavings,
    annualSavings: 12 * monthlySavings,
  });
  expect(headline(totals(49.99))).toEqual({
    hero: { label: "Current monthly spend", value: "$1,740", accent: false },
    pair: [
      { label: "Optimised monthly spend", value: "$1,690", accent: false },
      { label: "Annual savings", value: "$600", accent: false },
    ],
  });
  expect(headline(totals(50))).toEqual({
    hero: { label: "Annual savings", value: "$600", accent: true },
    pair: [
      { label: "Current monthly spend", value: "$1,740", accent: false },
      { label: "Optimised monthly spend", value: "$1,690", accent: false },
    ],
  });
});

test("waterfallBars: six bars, each lever starting where the last one ended", () => {
  const { totals } = mixed;
  const bars = waterfallBars(totals);
  expect(bars.map((b) => [b.key, b.label])).toEqual([
    ["current", "Current"],
    ["downgrade", "Model switch"],
    ["routing", "Routing"],
    ["caching", "Caching"],
    ["batch", "Batch"],
    ["optimised", "Optimised"],
  ]);
  expect(bars[0]).toEqual({
    key: "current",
    label: "Current",
    from: 0,
    to: totals.current,
    value: totals.current,
  });
  for (let i = 1; i <= 4; i++) {
    expect(bars[i].from).toBe(bars[i - 1].to);
    expect(bars[i].from - bars[i].to).toBeCloseTo(bars[i].value, 9);
  }
  expect(bars[1].value).toBe(totals.savings.downgrade);
  expect(bars[3].value).toBe(0); // this workload leaves nothing to caching
  expect(bars[4].to).toBeCloseTo(totals.optimised, 6);
  expect(bars[5]).toEqual({
    key: "optimised",
    label: "Optimised",
    from: 0,
    to: totals.optimised,
    value: totals.optimised,
  });
});

test("modelNamesFrom maps every model ID to its display name", () => {
  const names = modelNamesFrom(engineData.snapshot);
  expect(Object.keys(names)).toHaveLength(engineData.snapshot.models.length);
  expect(names["gpt-4o"]).toBe("GPT-4o");
  expect(names["claude-opus-5-5"]).toBe("Claude Opus 5.5");
});

const flatTotals = (savings: Totals["savings"]): Totals => ({
  current: 1000,
  optimised: 1000 - Object.values(savings).reduce((x, y) => x + y, 0),
  monthlySavings: 0,
  annualSavings: 0,
  meterlineSaving: 0,
  savings,
});

test("hasLeverSavings: false only when every lever shows $0", () => {
  const zero = { downgrade: 0, routing: 1e-9, caching: 0, batch: 0 };
  expect(hasLeverSavings(flatTotals(zero))).toBe(false);
  expect(hasLeverSavings(flatTotals({ ...zero, batch: 0.01 }))).toBe(true);
});

test("figureSize: a font size that fits the figure in its own column", () => {
  expect(figureSize("$19,074", 56)).toBe("min(56px, 23.04cqi)");
  expect(figureSize("$1,000,000,000", 56)).toBe("min(56px, 11.52cqi)");
});

test("sourceLink: only a parseable https URL becomes a link", () => {
  expect(
    sourceLink("https://platform.claude.com/docs/en/pricing#batch"),
  ).toEqual({ host: "platform.claude.com", rest: "/docs/en/pricing#batch" });
  expect(sourceLink("http://example.com/a")).toBeNull();
  expect(sourceLink("/relative/path")).toBeNull();
  expect(sourceLink("not a url")).toBeNull();
  expect(sourceLink("javascript:alert(1)")).toBeNull();
});

test("inputFor: the workload line by ID, index first for repeated IDs", () => {
  const a = line({ id: "a", label: "A" });
  const b = line({ id: "b", label: "B" });
  const workload: Workload = { lines: [a, b] };
  expect(inputFor(workload, "b", 1)).toBe(b);
  expect(inputFor(workload, "b", 0)).toBe(b);
  expect(inputFor({ lines: [a, { ...a, label: "A2" }] }, "a", 1)?.label).toBe(
    "A2",
  );
  expect(inputFor(workload, "zzz", 5)).toBeUndefined();
});

test("lineTitle and modelName: fall back to a line number and the model ID", () => {
  expect(lineTitle(line({ label: "Support bot" }), 0)).toBe("Support bot");
  expect(lineTitle(line({ label: "" }), 1)).toBe("Line 2");
  expect(lineTitle(undefined, 2)).toBe("Line 3");
  expect(modelName({ "gpt-4o": "GPT-4o" }, "gpt-4o")).toBe("GPT-4o");
  expect(modelName({}, "mystery-model")).toBe("mystery-model");
});

test("formulas: each step once per report, the shared pricing split off once", () => {
  const { shared, steps } = formulas(mixed);
  expect(steps.map((s) => s.step)).toEqual([
    "baseline",
    "downgrade",
    "routing",
    "caching",
    "batch",
    "meterline",
  ]);
  expect(shared.length).toBeGreaterThan(1);
  expect(shared[0]).toMatch(/^Cost = Σ over models/);
  for (const term of shared) expect(term).toMatch(/^[A-Z].*\.$/);
  for (const s of steps) expect(s.text).not.toContain("Cost = Σ");
  const meterline = mixed.lines[0].math.find((m) => m.step === "meterline");
  expect(steps[5].text).toBe(meterline?.formula);
  const baseline = mixed.lines[0].math[0].formula;
  expect(`${steps[0].text} ${shared.join(" ")}`).toBe(baseline);
});

// A lever's cut: what its own step removed (the math trail's cost before and
// after the step, summed over lines, never below 0 on a line) ÷ the cost
// entering it. The tile's dollars stay the engine's settled saving.
const stepResult = (
  saving: number,
  steps: { before: number; after: number }[] | null,
  entering: number[],
) =>
  ({
    totals: {
      savings: { downgrade: saving, routing: 0, caching: 0, batch: 0 },
    },
    lines: entering.map((e, i) => ({
      currentModelId: "a",
      recommendedModelId: "a",
      costEntering: { downgrade: e, routing: 0, caching: 0, batch: 0 },
      math:
        steps === null
          ? [{ step: "downgrade", inputs: {} }]
          : [
              {
                step: "downgrade",
                inputs: {
                  costBefore: steps[i].before,
                  cost: steps[i].after,
                  applied: "yes",
                },
              },
            ],
    })),
  }) as unknown as EngineResult;

test("leverCut: the share of the cost entering a lever's step that the step removed", () => {
  // Worked case 1: $2,450 off $2,800 at the model switch → 88%.
  expect(
    leverCut(
      stepResult(2_450, [{ before: 2_800, after: 350 }], [2_800]),
      "downgrade",
    ),
  ).toEqual({ kind: "cut", share: 0.875, pct: "88%", paysForEarlier: false });
  // Worked case 2: two lines, $300 off $700 + $300 → 30%.
  const two = stepResult(
    300,
    [
      { before: 700, after: 500 },
      { before: 300, after: 200 },
    ],
    [700, 300],
  );
  expect(leverCut(two, "downgrade")).toMatchObject({ pct: "30%" });
  // Guards at both ends; a step that removed nothing is null.
  expect(
    leverCut(
      stepResult(4, [{ before: 1_000, after: 996 }], [1_000]),
      "downgrade",
    ),
  ).toMatchObject({ pct: "under 1%" });
  expect(
    leverCut(
      stepResult(996, [{ before: 1_000, after: 4 }], [1_000]),
      "downgrade",
    ),
  ).toMatchObject({ pct: "over 99%" });
  expect(
    leverCut(
      stepResult(0, [{ before: 1_000, after: 1_000 }], [1_000]),
      "downgrade",
    ),
  ).toBeNull();
});

test("leverCut falls back to saving ÷ cost entering for a stored report without step costs", () => {
  expect(leverCut(stepResult(300, null, [1_000]), "downgrade")).toEqual({
    kind: "cut",
    share: 0.3,
    pct: "30%",
    paysForEarlier: false,
  });
  expect(leverCut(stepResult(0, null, [1_000]), "downgrade")).toBeNull();
});

test("leverCut is the complement of the engine's gauge on a report with no costlier switch", () => {
  const workload: Workload = {
    lines: [
      {
        id: "a",
        label: "",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 100_000,
        inputTokens: 1_500,
        outputTokens: 400,
        task: "chat",
        quality: "good_enough",
        cachedPrefixShare: 0,
        batchableShare: 0,
        usesCaching: false,
        usesBatch: false,
      },
    ],
  };
  const r = runEngine(workload, engineData);
  for (const lever of ["downgrade", "routing"] as const) {
    const cut = leverCut(r, lever);
    expect(cut?.kind, lever).toBe("cut");
    expect(cut?.kind === "cut" ? cut.share : 0).toBeCloseTo(
      1 - r.grade.gauges[lever],
      9,
    );
  }
  expect(leverCut(r, "batch")).toBeNull();
});

// The engine's costlier-switch case (run.test.ts): a switch from "cur" to
// "mid" raises the cost from $320 to $352; routing then cuts $160 of it and
// batch $88, and the engine settles the $32 into routing ($128), so the four
// savings still sum to the total.
const costlierSwitch = (() => {
  const cur: ModelPrice = {
    id: "cur",
    provider: "openai",
    name: "Cur",
    role: "mid",
    inputPerM: 2,
    outputPerM: 6,
    caching: { kind: "none" },
    batchDiscount: null,
    sourceUrl: "https://example.com/cur",
    checkedOn: "2026-01-01",
  };
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: [
        ...fixtureData.snapshot.models.map((m) =>
          m.id === "mid" ? { ...m, inputPerM: 2.2, outputPerM: 6.6 } : m,
        ),
        cur,
      ],
    },
    tiers: [
      ...fixtureData.tiers,
      ...TASKS.map((task) => ({
        modelId: "cur",
        task,
        tier: "B" as const,
        sourceUrl: "https://example.com/cur",
        judgment: false,
      })),
    ],
  };
  const workload: Workload = {
    lines: [
      {
        id: "l",
        label: "",
        modelId: "cur",
        requestsPerMonth: 100_000,
        inputTokens: 1_000,
        outputTokens: 200,
        task: "classification",
        quality: "good_enough",
        cachedPrefixShare: 0,
        batchableShare: 1,
        usesCaching: false,
        usesBatch: false,
      },
    ],
  };
  return { data, workload, result: runEngine(workload, data) };
})();

test("on a costlier switch, each tile says what its step did", () => {
  const r = costlierSwitch.result;
  expect(r.lines[0].recommendedModelId).toBe("mid");
  expect(r.totals.savings).toEqual({
    downgrade: 0,
    routing: expect.closeTo(128, 6),
    caching: 0,
    batch: expect.closeTo(88, 6),
  });
  // The switch raised the cost; later steps paid it back.
  expect(leverCut(r, "downgrade")).toEqual({ kind: "costs-more" });
  // Routing's own step cut $160 of $352: 45%, though its settled saving is
  // $128, so part of it pays for the switch.
  expect(leverCut(r, "routing")).toEqual({
    kind: "cut",
    share: expect.closeTo(160 / 352, 9),
    pct: "45%",
    paysForEarlier: true,
  });
  expect(leverCut(r, "caching")).toBeNull();
  expect(leverCut(r, "batch")).toMatchObject({
    pct: "46%",
    paysForEarlier: false,
  });
});

// The tiles' words, rendered as the report renders them (Summary.tsx).
const tiles = (result: EngineResult, workload: Workload) =>
  renderToStaticMarkup(
    createElement(Summary, { result, workload, idPrefix: "report-X" }),
  )
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

test("the lever tiles say what each number is: the default example", () => {
  const workload: Workload = {
    lines: [
      {
        id: "a",
        label: "",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 100_000,
        inputTokens: 1_500,
        outputTokens: 400,
        task: "chat",
        quality: "good_enough",
        cachedPrefixShare: 0,
        batchableShare: 0,
        usesCaching: false,
        usesBatch: false,
      },
    ],
  };
  const text = tiles(runEngine(workload, engineData), workload);
  expect(text).toContain(
    "Model switch Still to save $2,450 /month Cuts 88% of the cost at this step",
  );
  expect(text).toContain(
    "Routing Still to save $78.75 /month Cuts 23% of the cost at this step",
  );
  expect(text).toContain("Caching Still to save — none Nothing left to gain");
  expect(text).toContain("Batch Still to save — none Nothing left to gain");
  expect(text).not.toMatch(
    /captured|pays for the model switch|switch costs more/,
  );
});

// One rule for every tile: E = the cost entering the step, A = the cost after
// it, summed over lines (A = E where the step is not applied). E − A > 0:
// "Cuts (E − A) ÷ E"; E − A < 0 with the step applied: it costs more here;
// otherwise "Nothing left to gain". "Part of this pays for an earlier step
// that cost more." only where E − A exceeds the tile's settled saving.
test("tiles on a costlier switch: the switch costs more here, routing pays part of it back", () => {
  // Switch: 320 → 352, E − A = −32. Routing: 352 → 192, 160 ÷ 352 = 45.5%,
  // settled $128 < $160. Batch: 192 → 104, 88 ÷ 192 = 45.8%, settled $88.
  const text = tiles(costlierSwitch.result, costlierSwitch.workload);
  expect(text).toContain(
    "Model switch Still to save — none This step costs more here; later steps pay it back.",
  );
  expect(text).toContain(
    "Routing Still to save $128 /month Cuts 45% of the cost at this step Part of this pays for an earlier step that cost more.",
  );
  expect(text).toContain("Caching Still to save — none Nothing left to gain");
  expect(text).toContain(
    "Batch Still to save $88.00 /month Cuts 46% of the cost at this step",
  );
  expect(text.match(/Part of this pays/g)).toHaveLength(1);
});

// run.test.ts "routing that costs more before batch is named, not blamed on
// the switch": Big → Lite 1,600 → 50, routing to Bulk 50 → 55, batch 55 → 40.
const costlierRouting = (() => {
  const model = (id: string, p: Partial<ModelPrice>): ModelPrice => ({
    id,
    provider: "openai",
    name: id,
    role: "mid",
    inputPerM: 1,
    outputPerM: 1,
    caching: { kind: "none" },
    batchDiscount: null,
    sourceUrl: `https://example.com/${id}`,
    checkedOn: "2026-01-01",
    ...p,
  });
  const tier = (modelId: string, t: "B" | "C") =>
    TASKS.map((task) => ({
      modelId,
      task,
      tier: t,
      sourceUrl: `https://example.com/${modelId}/tier`,
      judgment: false,
    }));
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: [
        ...fixtureData.snapshot.models,
        model("lite", { name: "Lite", inputPerM: 0.2, outputPerM: 1.5 }),
        model("bulk", {
          name: "Bulk",
          inputPerM: 0.3,
          outputPerM: 1.5,
          batchDiscount: 0.5,
        }),
      ],
    },
    tiers: [...fixtureData.tiers, ...tier("lite", "B"), ...tier("bulk", "C")],
  };
  const workload: Workload = {
    lines: [
      {
        id: "l",
        label: "",
        modelId: "big",
        requestsPerMonth: 100_000,
        inputTokens: 1_000,
        outputTokens: 200,
        task: "classification",
        quality: "good_enough",
        cachedPrefixShare: 0,
        batchableShare: 1,
        usesCaching: false,
        usesBatch: false,
      },
    ],
  };
  return { workload, result: runEngine(workload, data) };
})();

test("tiles on a costlier routing step: routing costs more here, batch pays part of it back", () => {
  // Switch: 1,600 → 50, 1,550 ÷ 1,600 = 96.9%, settled $1,550 (no extra
  // line). Routing: 50 → 55, E − A = −5, applied. Batch: 55 → 40,
  // 15 ÷ 55 = 27.3%, settled $10 < $15.
  const r = costlierRouting.result;
  expect(r.lines[0].recommendedModelId).toBe("lite");
  expect(r.lines[0].routedModelId).toBe("bulk");
  const text = tiles(r, costlierRouting.workload);
  expect(text).toContain(
    "Model switch Still to save $1,550 /month Cuts 97% of the cost at this step Routing",
  );
  expect(text).toContain(
    "Routing Still to save — none This step costs more here; later steps pay it back.",
  );
  expect(text).toContain("Caching Still to save — none Nothing left to gain");
  expect(text).toContain(
    "Batch Still to save $10.00 /month Cuts 27% of the cost at this step Part of this pays for an earlier step that cost more.",
  );
  expect(text).not.toMatch(/model switch\./i);
});

test("tiles on a mixed report: each step's net change over every line", () => {
  // Line A: Cur → Mid 320 → 352 (routing 352 → 192, batch 192 → 104).
  // Line B: Big → Cur 1,600 → 320 (routing 320 → 176, no batch).
  // Switch: E 1,920, A 672: 1,248 ÷ 1,920 = 65.0%; settled $1,280 is more than
  // the net $1,248, so no extra line. Routing: E 672, A 368: 304 ÷ 672 =
  // 45.2%; settled $272 < $304, so the extra line. Caching: no change.
  // Batch: E 368, A 280: 88 ÷ 368 = 23.9%; settled $88, no extra line.
  const lineA = costlierSwitch.workload.lines[0];
  const workload: Workload = {
    lines: [lineA, { ...lineA, id: "b", modelId: "big", batchableShare: 0 }],
  };
  const r = runEngine(workload, costlierSwitch.data);
  expect(r.totals.savings).toEqual({
    downgrade: expect.closeTo(1_280, 6),
    routing: expect.closeTo(272, 6),
    caching: 0,
    batch: expect.closeTo(88, 6),
  });
  const text = tiles(r, workload);
  expect(text).toContain(
    "Model switch Still to save $1,280 /month Cuts 65% of the cost at this step Routing",
  );
  expect(text).toContain(
    "Routing Still to save $272 /month Cuts 45% of the cost at this step Part of this pays for an earlier step that cost more.",
  );
  expect(text).toContain("Caching Still to save — none Nothing left to gain");
  expect(text).toContain(
    "Batch Still to save $88.00 /month Cuts 24% of the cost at this step",
  );
  expect(text.match(/Part of this pays/g)).toHaveLength(1);
});

// A line that keeps a model its provider is ending: the report must not say
// nothing needs changing.
const keeping = (r: EngineResult, ...ids: string[]): EngineResult => ({
  ...r,
  lines: ids.map((id) => ({
    ...mixed.lines[0],
    currentModelId: id,
    recommendedModelId: id,
  })),
});

test("a kept model that is ending is named in place of 'nothing to change'", () => {
  const efficient = graded("A", 99, true, 12);
  const one = keeping(efficient, "gpt-4o-mini");
  const said =
    "GPT-4o mini shuts down on 2027-01-14, so pick its replacement now.";
  expect(changeComing(one)).toBe(said);
  // The block below says it, so the verdict does not repeat the sentence.
  expect(verdict(one, mixedWorkload)).toBe(
    "Little to save, and a change is coming.",
  );
  expect(
    verdict(keeping(graded("A", 95, true, 60), "gpt-4o-mini"), mixedWorkload),
  ).toContain("$60.00/month, is still left to save. A change is coming.");
  const small = verdict(
    keeping(graded("B", 80, true, 30), "gpt-4o-mini"),
    mixedWorkload,
  );
  expect(small).toContain("only $30.00/month is at stake. A change is coming.");
  expect(small).not.toContain("worth your time");
  // With savings there is no block: the verdict carries the sentence.
  expect(
    verdict(
      routedOn(keeping(graded("B", 80, false, 400), "gpt-4o-mini"), []),
      mixedWorkload,
    ),
  ).toContain("you asked for. GPT-4o mini shuts down on 2027-01-14.");
  expect(
    changeComing(keeping(efficient, "gpt-4o-mini", "gemini-2.5-pro")),
  ).toBe(
    "GPT-4o mini (shuts down on 2027-01-14) and Gemini 2.5 Pro (already retired) are going away, so pick their replacements now.",
  );
  expect(changeComing(keeping(efficient, "gpt-6-luna"))).toBeNull();
  // A line that moves off the model still has to make the move in time.
  const off = (id: string) => ({
    ...one,
    lines: [{ ...one.lines[0], currentModelId: id }],
  });
  const moved = (id: string) =>
    changeComing({
      ...one,
      lines: [{ ...off(id).lines[0], recommendedModelId: "gpt-6-luna" }],
    });
  expect(moved("gpt-4o-mini")).toBe(
    "GPT-4o mini shuts down on 2027-01-14, so make the switch before then.",
  );
  expect(moved("gemini-2.5-pro")).toBe(
    "Gemini 2.5 Pro has already been retired by its provider, so make the switch now.",
  );
  // A kept model that only gets dearer says when and by how much; a moved one
  // needs nothing said.
  expect(changeComing(keeping(efficient, "gemini-3.6-flash"))).toBe(
    "Google doubles the price of Gemini 3.6 Flash on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.",
  );
  expect(moved("gemini-3.6-flash")).toBeNull();
  expect(
    changeComing(keeping(efficient, "gpt-4o-mini", "gemini-3.6-flash")),
  ).toBe(
    "GPT-4o mini (shuts down on 2027-01-14) and Gemini 3.6 Flash (dearer on 2027-01-01) are changing, so plan ahead now.",
  );
  const block = (standing: "efficient" | "nearly" | "small-stakes") =>
    renderToStaticMarkup(
      createElement(EfficientBlock, { standing, coming: said, idPrefix: "p" }),
    );
  expect(block("efficient")).toContain(
    "Nothing to save, but a change is coming",
  );
  expect(block("efficient")).not.toContain("needs changing");
  expect(block("nearly")).toContain("Nearly efficient, and a change is coming");
  expect(block("small-stakes")).toContain(
    "Small savings, but a change is coming",
  );
  expect(block("small-stakes")).not.toContain("Not worth your time");
  // The date does not break across lines on a phone.
  expect(block("efficient")).toContain(
    '<span class="whitespace-nowrap">2027-01-14</span>',
  );
});

test("verdict and tiles: nearly all reads 'over 99%', and a switch used by a later step says so", () => {
  const all = graded("F", 0, false, 400);
  const paid = { ...all, totals: { ...all.totals, optimised: 1 } };
  expect(verdict(routedOn(paid, []), mixedWorkload)).toContain(
    "Over 99% of this spend can go",
  );
  // The model switch moves a line but cuts nothing at its own step.
  const [first] = mixed.lines;
  const flat: EngineResult = {
    ...mixed,
    totals: {
      ...mixed.totals,
      savings: { ...mixed.totals.savings, downgrade: 0 },
    },
    lines: [
      {
        ...first,
        currentModelId: "gpt-4o",
        recommendedModelId: "gpt-6-luna",
        savings: { ...first.savings, downgrade: 0 },
        costEntering: { ...first.costEntering, downgrade: 0 },
        math: [],
      },
    ],
  };
  const text = renderToStaticMarkup(
    createElement(Summary, {
      result: flat,
      workload: mixedWorkload,
      idPrefix: "p",
    }),
  );
  expect(text).toContain("Saves nothing by itself; a later step uses it.");
});

test("a line that leaves an ending model without saving is still a change coming", () => {
  const [first] = mixed.lines;
  const moved: EngineResult = {
    ...graded("A", 100, true, 0),
    totals: {
      ...mixed.totals,
      monthlySavings: 0,
      savings: { downgrade: 0, routing: 0, caching: 0, batch: 0 },
    },
    lines: [
      {
        ...first,
        currentModelId: "gpt-4o-mini",
        recommendedModelId: "gpt-6-luna",
        currentCost: 10,
        optimisedCost: 10,
        costEntering: { downgrade: 10, routing: 10, caching: 10, batch: 10 },
        math: [],
      },
    ],
  };
  expect(changeComing(moved)).toBe(
    "GPT-4o mini shuts down on 2027-01-14, so make the switch before then.",
  );
  // No later step uses a switch that saves nothing at all.
  const text = renderToStaticMarkup(
    createElement(Summary, {
      result: moved,
      workload: mixedWorkload,
      idPrefix: "p",
    }),
  );
  expect(text).not.toContain("a later step uses it");
});

// The two reports the reviewer read: neither may say there is nothing to
// change, or that it is not worth the time, without naming the shutdown.
test.each([
  [
    "gpt-4o-mini",
    "2027-01-14",
    { requestsPerMonth: 40_000, inputTokens: 1_200, outputTokens: 300 },
    { quality: "good_enough", cachedPrefixShare: 0 },
  ],
  [
    "claude-sonnet-4-20250514",
    "retired",
    { requestsPerMonth: 100_000, inputTokens: 3_000, outputTokens: 400 },
    {
      quality: "frontier",
      cachedPrefixShare: 0.5,
      usesBatch: true,
      usesCaching: true,
    },
  ],
] as const)("real data: a report on %s names the shutdown", (modelId, when, size, more) => {
  const workload: Workload = {
    lines: [
      line({ modelId, task: "chat", batchableShare: 1, ...size, ...more }),
    ],
  };
  const result = runEngine(workload, engineData);
  const plan = leadFormFor(result);
  const page = [
    verdict(result, workload),
    plan.variant === "price_alert"
      ? renderToStaticMarkup(
          createElement(EfficientBlock, {
            standing: plan.standing,
            coming: changeComing(result),
            idPrefix: "p",
          }),
        )
      : "",
  ].join(" ");
  expect(page).toContain(when);
  expect(page).not.toMatch(/needs changing|not worth your time/i);
});

// With savings there is no block, so the grade tile carries the sentence: it
// has room for a short one only (measured at 820 px).
test("the verdict names a change briefly; the list stays for the block", () => {
  const savings = (...ids: string[]) =>
    verdict(
      routedOn(keeping(graded("B", 80, false, 400), ...ids), []),
      mixedWorkload,
    );
  expect(savings("gpt-4o-mini", "gemini-2.5-pro")).toContain(
    "you asked for. GPT-4o mini and Gemini 2.5 Pro are ending.",
  );
  expect(savings("gpt-4o", "gpt-4o-mini", "gemini-2.5-pro")).toContain(
    "you asked for. 3 of your models are ending: see below.",
  );
  expect(savings("gpt-4o", "gpt-4.1")).toContain(
    "you asked for. GPT-4.1 and GPT-4o are ending.",
  );
  expect(savings("gemini-2.5-pro")).toContain(
    "you asked for. Gemini 2.5 Pro is retired: replace it now.",
  );
  expect(savings("gpt-4o-mini")).toContain(
    "you asked for. GPT-4o mini shuts down on 2027-01-14.",
  );
  expect(
    savings("claude-sonnet-4-5-20250929", "gemini-3.1-flash-lite"),
  ).toContain("you asked for. 2 of your models are ending: see below.");
  // The savings sentence itself is said in fewer words, to leave that room.
  expect(savings("gemini-2.5-pro")).toContain(
    "of this spend can go without dropping below the quality you asked for.",
  );
  expect(savings("gemini-3.6-flash")).toContain(
    "you asked for. Gemini 3.6 Flash gets dearer on 2027-01-01.",
  );
  expect(savings("gpt-4o-mini", "gemini-3.6-flash")).toContain(
    "you asked for. 2 of your models are changing: see below.",
  );
});

test("the report tells the block about a change, and labels what an option costs", () => {
  const workload: Workload = {
    lines: [
      line({
        modelId: "gpt-4o-mini",
        requestsPerMonth: 1_000,
        task: "chat",
        quality: "frontier",
        batchableShare: 0,
      }),
    ],
  };
  const html = renderToStaticMarkup(
    createElement(Report, {
      result: runEngine(workload, engineData),
      workload,
      modelNames: modelNamesFrom(engineData.snapshot),
      idPrefix: "p",
    }),
  );
  expect(html).toContain("Nothing to save, but a change is coming</h2>");
  expect(html).toContain("Monthly cost, with all changes");
});

// Under $50 a month can still be up to $500 a year: not "nothing".
test("a change coming says nothing to save only when nothing is left", () => {
  const ending = (saved: number) =>
    keeping(graded("A", 99, true, saved), "gpt-4o-mini");
  expect(verdict(ending(12), mixedWorkload)).toBe(
    "Little to save, and a change is coming.",
  );
  expect(verdict(ending(0.000_000_1), mixedWorkload)).toBe(
    "Nothing to save, but a change is coming.",
  );
  const block = (left: boolean) =>
    renderToStaticMarkup(
      createElement(EfficientBlock, {
        standing: "efficient",
        coming: "x",
        left,
        idPrefix: "p",
      }),
    );
  expect(block(true)).toContain("Little to save, and a change is coming</h2>");
  expect(block(false)).toContain(
    "Nothing to save, but a change is coming</h2>",
  );
});
