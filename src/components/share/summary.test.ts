import { afterEach, describe, expect, it, vi } from "vitest";
import { engineData } from "@/data";
import {
  EFFICIENT_BELOW,
  type EngineResult,
  type Letter,
  runEngine,
} from "@/engine";
import { workloadSchema } from "@/schema/workload";
import stored from "@/server/fixtures/stored-result-v1.json";
import { resultSchema } from "@/server/result-schema";
import { headlineLines, subLines } from "./OgCard";
import {
  imageAlt,
  reportMetadata,
  shareLinks,
  shareSummary,
  shareText,
  siteUrl,
} from "./summary";

// A result with only what the share builders read set to meaningful values.
function result(
  letter: Letter,
  current: number,
  optimised: number,
  score = 50,
): EngineResult {
  const monthlySavings = current - optimised;
  return {
    snapshotId: "test",
    engineVersion: "1",
    lines: [],
    totals: {
      current,
      optimised,
      monthlySavings,
      annualSavings: 12 * monthlySavings,
      meterlineSaving: 0,
      savings: { downgrade: monthlySavings, routing: 0, caching: 0, batch: 0 },
    },
    grade: {
      score,
      letter,
      gauges: { downgrade: 0, routing: 1, caching: 1, batch: 1 },
    },
    flags: { efficient: false, meterlineProminent: false },
  };
}

// A real stored report: F, 25, $2,962.50 → $730.09 a month.
const fixture: EngineResult = resultSchema.parse(stored.result);
const workload = workloadSchema.parse(stored.workload);
const nearly = result("A", 10_000, 9_400, 94); // $600/month
const efficient = result("A", 1_000, 980, 98); // $20/month
const small = result("D", 80, 40, 50); // $40/month
const URL_ = "https://rightsize.example/r/AbCdEfGhIjKl";

describe("shareSummary", () => {
  it("savings: a grade below A with savings worth acting on", () => {
    expect(shareSummary(fixture)).toEqual({
      letter: "F",
      score: 25,
      standing: "savings",
      headline: "$26,789 a year could be saved",
      sub: "Now $2,963/month · could be $730/month",
    });
  });

  it("nearly: an A that still has savings worth acting on", () => {
    expect(shareSummary(nearly)).toEqual({
      letter: "A",
      score: 94,
      standing: "nearly",
      headline: "$7,200 a year still to save",
      sub: "Nearly efficient · $10,000/month today",
    });
  });

  it("efficient: an A with little left, still showing the figure", () => {
    expect(shareSummary(efficient)).toEqual({
      letter: "A",
      score: 98,
      standing: "efficient",
      headline: "Already efficient",
      sub: "$240 a year left to save · $1,000/month today",
    });
  });

  it("small: a grade below A with too little at stake to act on", () => {
    expect(shareSummary(small)).toEqual({
      letter: "D",
      score: 50,
      standing: "small",
      headline: "$480 a year at stake",
      sub: "Inefficient, but not worth fixing yet · $80.00/month today",
    });
  });

  it("puts the efficient threshold itself on the savings side", () => {
    const at = EFFICIENT_BELOW;
    const below = EFFICIENT_BELOW - 0.01;
    expect(shareSummary(result("C", 1_000, 1_000 - at)).standing).toBe(
      "savings",
    );
    expect(shareSummary(result("C", 1_000, 1_000 - below)).standing).toBe(
      "small",
    );
    expect(shareSummary(result("A", 1_000, 1_000 - at)).standing).toBe(
      "nearly",
    );
    expect(shareSummary(result("A", 1_000, 1_000 - below)).standing).toBe(
      "efficient",
    );
  });

  it("zero spend reads as efficient with a $0 figure", () => {
    expect(shareSummary(result("A", 0, 0, 100))).toMatchObject({
      standing: "efficient",
      headline: "Already efficient",
      sub: "$0 a year left to save · $0/month today",
    });
  });

  it("a ten-figure saving keeps every digit", () => {
    const big = result("F", 150_000_000, 47_119_175.75, 31);
    expect(shareSummary(big)).toMatchObject({
      standing: "savings",
      headline: "$1,234,569,891 a year could be saved",
      sub: "Now $150,000,000/month · could be $47,119,176/month",
    });
  });
});

describe("reportMetadata", () => {
  it.each([
    [
      fixture,
      "Grade F: $26,789 a year could be saved | Rightsize",
      "Now $2,963/month · could be $730/month. See the math and grade your own LLM bill.",
    ],
    [
      nearly,
      "Grade A: $7,200 a year still to save | Rightsize",
      "Nearly efficient · $10,000/month today. See the math and grade your own LLM bill.",
    ],
    [
      efficient,
      "Grade A: Already efficient | Rightsize",
      "$240 a year left to save · $1,000/month today. See the math and grade your own LLM bill.",
    ],
    [
      small,
      "Grade D: $480 a year at stake | Rightsize",
      "Inefficient, but not worth fixing yet · $80.00/month today. See the math and grade your own LLM bill.",
    ],
  ])("title and description: %#", (r, title, description) => {
    const m = reportMetadata(r, URL_);
    expect(m.title).toBe(title);
    expect(m.description).toBe(description);
    expect(m.openGraph).toMatchObject({ title, description });
    expect(m.twitter).toMatchObject({ title, description });
  });

  it("is a large-image card, canonical to the report, and not indexed", () => {
    const m = reportMetadata(fixture, URL_);
    expect(m.openGraph).toEqual({
      type: "website",
      url: URL_,
      siteName: "Rightsize",
      title: m.title,
      description: m.description,
    });
    expect(m.twitter).toEqual({
      card: "summary_large_image",
      title: m.title,
      description: m.description,
    });
    expect(m.alternates).toEqual({ canonical: URL_ });
    expect(m.robots).toEqual({ index: false, follow: true });
  });

  it("sets no image URLs: the opengraph-image file adds them", () => {
    const m = reportMetadata(fixture, URL_);
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).not.toHaveProperty("images");
  });
});

describe("shareText", () => {
  it.each([
    [
      fixture,
      "My LLM bill got an F: $26,789 a year could be saved. Graded with Rightsize.",
    ],
    [
      result("B", 1_000, 800, 80),
      "My LLM bill got a B: $2,400 a year could be saved. Graded with Rightsize.",
    ],
    [
      nearly,
      "My LLM bill got an A: nearly efficient, $7,200 a year still to save. Graded with Rightsize.",
    ],
    [
      efficient,
      "My LLM bill got an A: already efficient. Graded with Rightsize.",
    ],
    [
      small,
      "My LLM bill got a D, but only $480 a year is at stake. Graded with Rightsize.",
    ],
    [
      result("C", 100, 70, 70),
      "My LLM bill got a C, but only $360 a year is at stake. Graded with Rightsize.",
    ],
    [
      result("F", 100, 70, 30),
      "My LLM bill got an F, but only $360 a year is at stake. Graded with Rightsize.",
    ],
  ])("%#", (r, text) => expect(shareText(r)).toBe(text));
});

describe("imageAlt", () => {
  it("says the grade, score, headline and sub in words", () => {
    expect(imageAlt(shareSummary(fixture))).toBe(
      "Rightsize LLM spend report: grade F, 25 out of 100. $26,789 a year could be saved. Now $2,963/month, could be $730/month.",
    );
    expect(imageAlt(shareSummary(efficient))).toBe(
      "Rightsize LLM spend report: grade A, 98 out of 100. Already efficient. $240 a year left to save, $1,000/month today.",
    );
  });
});

describe("shareLinks", () => {
  it("encodes the URL and text so neither can break the link", () => {
    const url = "https://rightsize.example/r/a b&c=d#e?é";
    const text = "Grade A & more #1: café 100%";
    const { x, linkedin } = shareLinks(url, text);

    expect(x.startsWith("https://twitter.com/intent/tweet?")).toBe(true);
    const xq = new URL(x).searchParams;
    expect(xq.get("text")).toBe(text);
    expect(xq.get("url")).toBe(url);
    expect([...xq.keys()]).toEqual(["text", "url"]);
    expect(new URL(x).hash).toBe("");

    expect(
      linkedin.startsWith("https://www.linkedin.com/sharing/share-offsite/?"),
    ).toBe(true);
    const lq = new URL(linkedin).searchParams;
    expect(lq.get("url")).toBe(url);
    expect([...lq.keys()]).toEqual(["url"]);
    expect(new URL(linkedin).hash).toBe("");

    // Spaces as %20, not "+", and nothing outside ASCII left raw.
    expect(x).not.toMatch(/[ +#é]/);
    expect(x).toContain(
      "text=Grade%20A%20%26%20more%20%231%3A%20caf%C3%A9%20100%25",
    );
  });
});

describe("siteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("NEXT_PUBLIC_SITE_URL wins when it is set and valid", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "rightsize.vercel.app");
    expect(siteUrl("https://rightsize.example").href).toBe(
      "https://rightsize.example/",
    );
  });

  it("falls back to Vercel's production host when it is unset", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "rightsize.vercel.app");
    expect(siteUrl(undefined).href).toBe("https://rightsize.vercel.app/");
  });

  it("falls back to Vercel's production host when it is malformed", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "rightsize.vercel.app");
    expect(siteUrl("rightsize.example").href).toBe(
      "https://rightsize.vercel.app/",
    );
  });

  it("falls back to localhost when both are unset", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    expect(siteUrl(undefined).href).toBe("http://localhost:3000/");
  });

  it("uses an absolute http(s) URL as given", () => {
    expect(siteUrl("https://rightsize.example").href).toBe(
      "https://rightsize.example/",
    );
    expect(siteUrl("http://localhost:3451").host).toBe("localhost:3451");
  });

  it.each([
    undefined,
    "",
    "rightsize.example",
    "localhost:3000",
    "ftp://x.y",
    "/r",
  ])("falls back to the local dev origin for %j", (raw) => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    expect(siteUrl(raw).href).toBe("http://localhost:3000/");
  });
});

describe("card lines", () => {
  it("breaks every dollar headline after 'a year'", () => {
    expect(headlineLines("$26,789 a year could be saved")).toEqual([
      "$26,789 a year",
      "could be saved",
    ]);
    expect(headlineLines("$7,200 a year still to save")).toEqual([
      "$7,200 a year",
      "still to save",
    ]);
    expect(headlineLines("$480 a year at stake")).toEqual([
      "$480 a year",
      "at stake",
    ]);
    expect(headlineLines("Already efficient")).toEqual(["Already efficient"]);
  });

  it("keeps a short sub on one line with its separator", () => {
    expect(subLines("Now $2,963/month · could be $730/month")).toEqual([
      "Now $2,963/month · could be $730/month",
    ]);
  });

  it("puts a long sub's parts on their own lines, never ending in '·'", () => {
    for (const sub of [
      "Now $150,000,000/month · could be $47,119,176/month",
      "Inefficient, but not worth fixing yet · $80.00/month today",
      // 46 and 47 characters, digit-heavy: about 0.57 em a character, so
      // they wrap mid-figure in the image if kept on one line.
      "Now $1,000,000/month · could be $100,000/month",
      "Now $10,000,000/month · could be $100,000/month",
    ]) {
      const lines = subLines(sub);
      expect(lines).toEqual(sub.split(" · "));
      for (const line of lines) expect(line).not.toMatch(/·\s*$/);
    }
  });
});

describe("no user text in anything shared", () => {
  const MARK = "ZQXJ";
  const [first, second] = workload.lines;
  const r = runEngine(
    {
      lines: [
        { ...first, id: `${MARK}-line-id`, label: `${MARK} secret label` },
        {
          ...second,
          id: `${MARK}-second`,
          label: `${MARK} acme corp`,
        },
      ],
    },
    engineData,
  );

  it("the result itself carries the marked IDs (the test can catch a leak)", () => {
    expect(JSON.stringify(r)).toContain(MARK);
  });

  it("never reaches the summary, metadata, share text, alt text, or links", () => {
    const summary = shareSummary(r);
    const text = shareText(r);
    const outputs = [
      JSON.stringify(summary),
      JSON.stringify(reportMetadata(r, URL_)),
      text,
      imageAlt(summary),
      JSON.stringify(shareLinks(URL_, text)),
    ];
    for (const out of outputs) expect(out).not.toContain(MARK);
  });
});

it("a kept model that is ending: the card does not say 'Already efficient', and names no model", () => {
  const on = (modelId: string, quality: "frontier" | "cheapest") =>
    runEngine(
      {
        lines: [
          {
            id: "a",
            label: "",
            modelId,
            requestsPerMonth: 1_000,
            inputTokens: 1_000,
            outputTokens: 200,
            task: "chat",
            quality,
            cachedPrefixShare: 0,
            batchableShare: 0,
            usesCaching: false,
            usesBatch: false,
          },
        ],
      },
      engineData,
    );
  const ending = on("gpt-4o-mini", "frontier");
  expect(shareSummary(ending).headline).toBe("Nothing to save today");
  expect(shareText(ending)).toBe(
    "My LLM bill got an A: nothing to save today. Graded with Rightsize.",
  );
  const title = String(reportMetadata(ending, "https://x.test/r/1").title);
  expect(title).toBe("Grade A: Nothing to save today | Rightsize");
  expect(
    JSON.stringify(reportMetadata(ending, "https://x.test/r/1")),
  ).not.toContain("GPT");
  expect(shareSummary(on("gpt-6-luna", "cheapest")).headline).toBe(
    "Already efficient",
  );
});

it("says little, not nothing, when something is left on an ending model", () => {
  const result = runEngine(
    {
      lines: [
        {
          id: "a",
          label: "",
          modelId: "gpt-4o-mini",
          requestsPerMonth: 1_000,
          inputTokens: 1_000,
          outputTokens: 200,
          task: "chat",
          quality: "frontier",
          cachedPrefixShare: 0,
          batchableShare: 0.1,
          usesCaching: false,
          usesBatch: false,
        },
      ],
    },
    engineData,
  );
  expect(result.grade.letter).toBe("A");
  expect(result.totals.monthlySavings).toBeGreaterThan(0.01);
  expect(shareSummary(result).headline).toBe("Little to save today");
  expect(shareText(result)).toBe(
    "My LLM bill got an A: little to save today. Graded with Rightsize.",
  );
});

// The card asks the page's own question (view.ts changeComing), so a kept and
// a moved-off ending model both count.
const miniReport = () =>
  runEngine(
    {
      lines: [
        {
          id: "a",
          label: "",
          modelId: "gpt-4o-mini",
          requestsPerMonth: 40_000,
          inputTokens: 1_200,
          outputTokens: 300,
          task: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0,
          batchableShare: 1,
          usesCaching: false,
          usesBatch: false,
        },
      ],
    },
    engineData,
  );

it("small savings on an ending model: not 'not worth fixing'", () => {
  const result = miniReport();
  const s = shareSummary(result);
  expect(s.standing).toBe("small");
  expect(s.headline).toBe("Small savings: $91.80 a year");
  expect(s.sub).toBe("A change is coming · $14.40/month today");
  expect(shareText(result)).toBe(
    "My LLM bill got a D: small savings, $91.80 a year, and a change is coming. Graded with Rightsize.",
  );
});

it("a line that moves off an ending model is not 'Already efficient'", () => {
  const r = miniReport();
  const moved = {
    ...r,
    grade: { ...r.grade, letter: "A" as const },
    lines: r.lines.map((l) => ({ ...l, recommendedModelId: "gpt-6-luna" })),
  };
  expect(shareSummary(moved).headline).toBe("Little to save today");
});
