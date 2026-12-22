import { describe, expect, it } from "vitest";
import {
  draftWorkloadSchema,
  isWellFormedText,
  leadSchema,
  lineSchema,
  storedWorkloadSchema,
  type WorkloadLine,
  workloadSchema,
} from "@/schema/workload";

const line: WorkloadLine = {
  id: "line-1",
  label: "Support bot",
  modelId: "big",
  requestsPerMonth: 1_000_000,
  inputTokens: 1_500,
  outputTokens: 300,
  task: "chat",
  quality: "good_enough",
  cachedPrefixShare: 0.6,
  batchableShare: 0,
  usesCaching: true,
  usesBatch: false,
};

const lead = {
  email: "ana@example.com",
  kind: "save_report",
  wantsCall: false,
  reportId: "r_123",
  website: "",
};

describe("lineSchema", () => {
  it("parses a valid line", () => {
    expect(lineSchema.parse(line)).toEqual(line);
  });

  it.each([
    ["negative", -1],
    ["above 10 billion", 1e11],
    ["fractional", 1.5],
  ])("rejects a %s requestsPerMonth", (_, requestsPerMonth) => {
    const result = lineSchema.safeParse({ ...line, requestsPerMonth });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["requestsPerMonth"]);
  });

  // Postgres text and jsonb cannot store U+0000; no control character is kept.
  it.each([
    ["label", "a\u0000b"],
    ["label", "a\nb"],
    ["id", "a\u0000b"],
    ["id", "a\nb"],
  ])("rejects a control character in %s (%j)", (field, value) => {
    const result = lineSchema.safeParse({ ...line, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });

  it.each([
    "Café crème",
    "Support 🤖",
    "ग्राहक सहायता",
    "客服机器人",
  ])("accepts the label %j", (label) => {
    expect(lineSchema.safeParse({ ...line, label }).success).toBe(true);
  });

  // A lone surrogate is not valid Unicode; the database would reject it.
  it.each([
    ["label", "a\uD800b"],
    ["id", "a\uDC00"],
  ])("rejects a lone surrogate in %s", (field, value) => {
    const result = lineSchema.safeParse({ ...line, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });

  it("accepts an id of 64 characters and rejects 65", () => {
    const id = (n: number) => "x".repeat(n);
    expect(lineSchema.safeParse({ ...line, id: id(64) }).success).toBe(true);
    const result = lineSchema.safeParse({ ...line, id: id(65) });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["id"]);
  });

  it("rejects cachedPrefixShare above 1", () => {
    const result = lineSchema.safeParse({ ...line, cachedPrefixShare: 1.2 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["cachedPrefixShare"]);
  });
});

describe("workloadSchema", () => {
  it("accepts 1 and 10 lines", () => {
    expect(workloadSchema.safeParse({ lines: [line] }).success).toBe(true);
    const ten = Array.from({ length: 10 }, () => line);
    expect(workloadSchema.safeParse({ lines: ten }).success).toBe(true);
  });

  it.each([0, 11])("rejects %i lines", (count) => {
    const lines = Array.from({ length: count }, () => line);
    const result = workloadSchema.safeParse({ lines });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["lines"]);
  });
});

describe("draftWorkloadSchema", () => {
  it("accepts an unknown model and volume with the inferred fields listed", () => {
    const draft = {
      lines: [
        {
          ...line,
          modelId: null,
          requestsPerMonth: null,
          inferred: ["inputTokens"],
        },
      ],
    };
    expect(draftWorkloadSchema.safeParse(draft).success).toBe(true);
    expect(workloadSchema.safeParse(draft).success).toBe(false);
  });

  it("keeps the real bounds on draft numbers", () => {
    const draft = { lines: [{ ...line, requestsPerMonth: -1, inferred: [] }] };
    const result = draftWorkloadSchema.safeParse(draft);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([
      "lines",
      0,
      "requestsPerMonth",
    ]);
  });

  it("rejects an inferred name that is not a line field", () => {
    const draft = { lines: [{ ...line, inferred: ["notAField"] }] };
    const result = draftWorkloadSchema.safeParse(draft);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["lines", 0, "inferred", 0]);
  });
});

describe("leadSchema", () => {
  it("parses a valid lead", () => {
    expect(leadSchema.safeParse(lead).success).toBe(true);
  });

  it("rejects a filled honeypot website", () => {
    const result = leadSchema.safeParse({ ...lead, website: "spam.example" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["website"]);
  });

  it("rejects a bad email", () => {
    const result = leadSchema.safeParse({ ...lead, email: "not-an-email" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["email"]);
  });

  // Same rules as a workload label: no control character, no lone surrogate.
  it.each([
    ["company", "Ac\u0000me"],
    ["company", "Ac\nme"],
    ["company", "Ac\u007Fme"],
    ["company", "Ac\uD800me"],
    ["role", "C\u0007TO"],
    ["role", "CTO\uDC00"],
  ])("rejects %s %j", (field, value) => {
    const result = leadSchema.safeParse({ ...lead, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });

  it.each([
    "Société Générale",
    "Müller & Söhne GmbH",
    "株式会社テスト",
    "टाटा",
    "Acme 🚀",
  ])("accepts the company and role %j", (text) => {
    expect(
      leadSchema.safeParse({ ...lead, company: text, role: text }).success,
    ).toBe(true);
  });
});

describe("isWellFormedText", () => {
  it.each([
    ["a lone high surrogate", false, "a\uD800b"],
    ["a lone low surrogate", false, "a\uDC00b"],
    ["a reversed pair", false, "\uDE00\uD83D"],
    ["a high surrogate at the end", false, "ok\uD83D"],
    ["a valid pair", true, "\uD83D\uDE00"],
    ["an emoji joiner sequence", true, "\u{1F469}\u200D\u{1F4BB}"],
    ["accents, Devanagari and CJK", true, "Café ग्राहक 客服"],
    ["an empty string", true, ""],
  ])("%s gives %s", (_, expected, s) => {
    expect(isWellFormedText(s)).toBe(expected);
  });

  it("validation works where String.prototype.isWellFormed is missing", () => {
    const original = Object.getOwnPropertyDescriptor(
      String.prototype,
      "isWellFormed",
    );
    Object.defineProperty(String.prototype, "isWellFormed", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(lineSchema.safeParse({ ...line, label: "a\uD800" }).success).toBe(
        false,
      );
      expect(
        lineSchema.safeParse({ ...line, label: "Support \u{1F916}" }).success,
      ).toBe(true);
    } finally {
      if (original)
        Object.defineProperty(String.prototype, "isWellFormed", original);
    }
  });
});

describe("a workload of nothing", () => {
  it.each([
    "requestsPerMonth",
    "inputTokens",
  ] as const)("is refused for %s of 0, but still held by the draft and read back from a stored report", (field) => {
    const lines = [{ ...line, [field]: 0 }];
    expect(workloadSchema.safeParse({ lines }).success).toBe(false);
    expect(storedWorkloadSchema.safeParse({ lines }).success).toBe(true);
    expect(
      draftWorkloadSchema.safeParse({
        lines: [{ ...lines[0], inferred: [] }],
      }).success,
    ).toBe(true);
  });

  it("may have no output tokens", () => {
    expect(
      workloadSchema.safeParse({ lines: [{ ...line, outputTokens: 0 }] })
        .success,
    ).toBe(true);
  });
});
