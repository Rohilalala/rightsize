import { afterEach, describe, expect, it, vi } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { overLimit as engineOverLimit } from "@/engine/select";
import { overLimit } from "@/schema/fit";
import { type DraftWorkload, workloadSchema } from "@/schema/workload";
import {
  clearUnknownModels,
  contextErrors,
  emptyDraft,
  emptyLine,
  formErrors,
  lineStatus,
  type ModelChoice,
  meterFor,
  modelChoices,
  newId,
  nextRows,
  setField,
  setTask,
  toWorkload,
  wholeNumber,
} from "./draft";

const filled = (): DraftWorkload => ({
  lines: [
    {
      ...emptyLine(),
      label: "Support bot",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 120_000,
    },
  ],
});

describe("emptyLine", () => {
  it("has the documented defaults", () => {
    const line = emptyLine();
    expect(line.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(line).toEqual({
      id: line.id,
      label: "",
      modelId: null,
      requestsPerMonth: null,
      task: "chat",
      quality: "good_enough",
      inputTokens: 1_500,
      outputTokens: 400,
      cachedPrefixShare: 0,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
      inferred: ["inputTokens", "outputTokens"],
    });
  });
});

describe("setField", () => {
  it("sets the value and drops only that key from inferred", () => {
    const line = setField(emptyLine(), "inputTokens", 900);
    expect(line.inputTokens).toBe(900);
    expect(line.inferred).toEqual(["outputTokens"]);
  });
});

describe("setTask", () => {
  it("refreshes token counts that are still inferred", () => {
    const line = setTask(emptyLine(), "classification");
    expect(line.task).toBe("classification");
    expect(line.inputTokens).toBe(800);
    expect(line.outputTokens).toBe(50);
    expect(line.inferred).toEqual(["inputTokens", "outputTokens"]);
  });

  it("never overwrites a token count the user typed", () => {
    const typed = setField(
      setTask(emptyLine(), "classification"),
      "inputTokens",
      900,
    );
    const line = setTask(typed, "code");
    expect(line.inputTokens).toBe(900);
    expect(line.outputTokens).toBe(1_000);
  });
});

describe("toWorkload", () => {
  it("reports a missing model and request count on their fields", () => {
    const result = toWorkload(emptyDraft());
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors["lines.0.modelId"]).toBe("Choose a model");
    expect(result.errors["lines.0.requestsPerMonth"]).toBe(
      "Enter requests per month",
    );
  });

  it("treats an emptied token field as an error, not 0", () => {
    const draft = filled();
    draft.lines[0] = setField(draft.lines[0], "outputTokens", Number.NaN);
    const result = toWorkload(draft);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toEqual(["lines.0.outputTokens"]);
  });

  it("returns a valid workload without inferred marks", () => {
    const result = toWorkload(filled());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.workload.lines[0]).not.toHaveProperty("inferred");
    expect(workloadSchema.safeParse(result.workload).success).toBe(true);
  });
});

describe("modelChoices", () => {
  const choices = modelChoices(snapshot);
  const byId = (id: string) => choices.find((c) => c.id === id);

  it("lists every model, 22 of them rated", () => {
    expect(choices).toHaveLength(92);
    expect(choices.filter((c) => !c.legacy)).toHaveLength(22);
  });

  it("labels each provider", () => {
    const labels = Object.fromEntries(
      choices.map((c) => [c.provider, c.providerLabel]),
    );
    expect(labels).toEqual({
      openai: "OpenAI",
      anthropic: "Anthropic",
      google: "Google",
      mistral: "Mistral",
      deepseek: "DeepSeek",
      open_weight: "Open-weight (Together)",
    });
  });

  it("maps caching and batch from the snapshot", () => {
    expect(byId("gpt-6.3-astra")).toMatchObject({
      caching: "automatic",
      batch: true,
      legacy: false,
    });
    expect(byId("claude-sonnet-5-5")).toMatchObject({
      caching: "explicit",
      batch: true,
    });
    expect(byId("Qwen/Qwen3.5-9B")).toMatchObject({
      caching: "none",
      batch: false,
    });
    expect(byId("gpt-4o")?.legacy).toBe(true);
  });
});

describe("wholeNumber", () => {
  it.each([
    ["2.4", 100, 2],
    ["2.5", 100, 3],
    ["-5", 100, 0],
    ["250", 100, 100],
    ["3e10", 10_000_000_000, 10_000_000_000],
    ["0", 100, 0],
    ["42", 100, 42],
  ])("%s with max %d becomes %d", (raw, max, expected) => {
    expect(wholeNumber(raw, max)).toBe(expected);
  });

  it.each([[""], ["  "], ["abc"], ["1e"]])("%j stays empty", (raw) => {
    expect(wholeNumber(raw, 100)).toBeNull();
  });
});

describe("clearUnknownModels", () => {
  it("clears a model that is not among the choices, and only that", () => {
    const known = { ...emptyLine("a"), modelId: "gpt-6.2-sol" };
    const unknown = {
      ...emptyLine("b"),
      modelId: "gpt-retired",
      inferred: ["modelId" as const, "inputTokens" as const],
    };
    const none = emptyLine("c");
    const result = clearUnknownModels(
      { lines: [known, unknown, none] },
      modelChoices(snapshot),
    );
    expect(result.lines).toEqual([
      known,
      { ...unknown, modelId: null, inferred: ["inputTokens"] },
      none,
    ]);
  });
});

describe("newId", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns distinct, non-empty IDs", () => {
    const ids = new Set(Array.from({ length: 100 }, () => newId()));
    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).not.toBe("");
  });

  it("works without crypto.randomUUID, as on a plain-HTTP LAN address", () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", {
      getRandomValues: (bytes: Uint8Array) => real.getRandomValues(bytes),
    });
    expect(globalThis.crypto.randomUUID).toBeUndefined();
    const ids = new Set(Array.from({ length: 100 }, () => newId()));
    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe("contextErrors and formErrors", () => {
  const models = modelChoices(snapshot).map((m) =>
    m.id === "gpt-6.2-sol" ? { ...m, contextWindow: 2_000 } : m,
  );
  const name = models.find((m) => m.id === "gpt-6.2-sol")?.name;
  const at = (input: number, output: number): DraftWorkload => ({
    lines: [{ ...filled().lines[0], inputTokens: input, outputTokens: output }],
  });

  it("flags both token fields when input plus output pass the window", () => {
    const message = `These requests would not fit ${name}'s context window of 2,000 tokens.`;
    expect(contextErrors(at(1_600, 401), models)).toEqual({
      "lines.0.inputTokens": message,
      "lines.0.outputTokens": message,
    });
  });

  it("allows a request that exactly fills the window, an unknown window, or an emptied field", () => {
    expect(contextErrors(at(1_600, 400), models)).toEqual({});
    expect(contextErrors(at(1_600, 401), modelChoices(snapshot))).toEqual({});
    expect(contextErrors(at(Number.NaN, 5_000), models)).toEqual({});
  });

  it("lists every error in page order, the schema's first on a shared field", () => {
    const draft: DraftWorkload = {
      lines: [
        { ...at(1_600, 401).lines[0] },
        { ...emptyLine(), requestsPerMonth: 5 },
      ],
    };
    expect(Object.keys(formErrors(draft, models))).toEqual([
      "lines.0.inputTokens",
      "lines.0.outputTokens",
      "lines.1.modelId",
    ]);
  });
});

describe("lineStatus", () => {
  const line = filled().lines[0];
  it("names what to fix first, a model before anything else, without repeating the field's message", () => {
    expect(
      lineStatus(line, {
        requestsPerMonth: "Enter requests per month",
        modelId: "Choose a model",
      }),
    ).toEqual({ kind: "missing", text: "Needs a model" });
    expect(
      lineStatus(
        { ...line, requestsPerMonth: null },
        { requestsPerMonth: "Enter requests per month" },
      ),
    ).toEqual({ kind: "missing", text: "Needs requests per month" });
    expect(
      lineStatus(
        { ...line, outputTokens: Number.NaN },
        { outputTokens: "Enter a number of tokens" },
      ),
    ).toEqual({ kind: "missing", text: "Needs output tokens" });
    expect(
      lineStatus(line, { inputTokens: "These requests would not fit …" }),
    ).toEqual({ kind: "missing", text: "Check input tokens" });
  });
  it("counts unconfirmed values, then says ready", () => {
    expect(lineStatus(line, {})).toEqual({
      kind: "check",
      text: "2 values to check",
    });
    expect(lineStatus({ ...line, inferred: ["label"] }, {})).toEqual({
      kind: "check",
      text: "1 value to check",
    });
    expect(lineStatus({ ...line, inferred: [] }, {})).toEqual({
      kind: "ready",
      text: "Ready",
    });
  });
});

describe("nextRows", () => {
  const a = { ...emptyLine("a") };
  const b = { ...emptyLine("b") };
  const c = { ...emptyLine("c") };
  const none = () => false;
  const state = (seen: string[], open: string[]) => ({
    seen: new Set(seen),
    open: new Set(open),
  });

  it("opens a line seen for the first time when its rule says so", () => {
    const next = nextRows(state(["a"], []), [a, b], (l) => l.id === "b");
    expect(next).toEqual(state(["a", "b"], ["b"]));
  });

  it("opens a line left alone, and keeps it open in its own right", () => {
    const alone = nextRows(state(["a", "b"], []), [a], none);
    expect(alone).toEqual(state(["a"], ["a"]));
    // Another line arrives: the first stays open.
    expect(nextRows(state(["a"], ["a"]), [a, c], none)).toEqual(
      state(["a", "c"], ["a"]),
    );
  });

  it("forgets removed lines", () => {
    expect(nextRows(state(["a", "b", "c"], ["b", "c"]), [a, c], none)).toEqual(
      state(["a", "c"], ["c"]),
    );
  });

  it("returns null when nothing changes, so the form does not re-render for it", () => {
    expect(nextRows(state(["a", "b"], ["b"]), [a, b], none)).toBeNull();
    expect(nextRows(state(["a"], ["a"]), [a], none)).toBeNull();
  });
});

describe("the form's fit check and the engine's", () => {
  it("are one function", () => {
    expect(engineOverLimit).toBe(overLimit);
  });

  it("flag exactly the same lines for every model in the snapshot", () => {
    const models = modelChoices(snapshot);
    for (const m of snapshot.models) {
      const window = m.contextWindow ?? 1_000_000;
      const cap = m.maxInputTokens ?? window;
      for (const [inputTokens, outputTokens] of [
        [1_000, 100],
        [cap, 0],
        [cap + 1, 0],
        [window - 10, 10],
        [window - 10, 11],
      ]) {
        const draft: DraftWorkload = {
          lines: [
            {
              ...emptyLine(),
              modelId: m.id,
              requestsPerMonth: 1,
              inputTokens,
              outputTokens,
            },
          ],
        };
        const formSays = Object.keys(contextErrors(draft, models)).length > 0;
        const engineSays =
          engineOverLimit(m, { inputTokens, outputTokens }) !== null;
        expect(formSays, `${m.id} ${inputTokens}+${outputTokens}`).toBe(
          engineSays,
        );
      }
    }
  });
});

describe("meterFor: the context meter shows only when it says something", () => {
  const model = (limits: Partial<ModelChoice>): ModelChoice => ({
    ...modelChoices(snapshot)[0],
    contextWindow: undefined,
    maxInputTokens: undefined,
    contextIsInputLimit: undefined,
    ...limits,
  });
  const at = (inputTokens: number, outputTokens: number) => ({
    inputTokens,
    outputTokens,
  });

  it("hides it below a quarter of the window, shows it from exactly a quarter", () => {
    const m = model({ contextWindow: 1_000 });
    expect(meterFor(m, at(200, 49))).toBeNull();
    expect(meterFor(m, at(200, 50))).toMatchObject({ over: false });
    expect(meterFor(m, at(900, 100))).toMatchObject({ over: false });
  });

  it("shows it, marked over, past the window or a published input cap", () => {
    expect(
      meterFor(model({ contextWindow: 1_000 }), at(900, 101)),
    ).toMatchObject({
      over: true,
    });
    expect(
      meterFor(
        model({ contextWindow: 1_000_000, maxInputTokens: 922_000 }),
        at(922_001, 0),
      ),
    ).toMatchObject({ over: true, limit: 922_000, of: "maximum input" });
  });

  it("counts input alone where the window is an input limit", () => {
    const m = model({ contextWindow: 1_000, contextIsInputLimit: true });
    expect(meterFor(m, at(249, 5_000))).toBeNull();
    expect(meterFor(m, at(250, 0))).toMatchObject({
      over: false,
      of: "input limit",
      inputOnly: true,
    });
  });

  it("measures against the limit that binds the request, as the field error does", () => {
    // GPT-6.3 Astra's limits: the input cap binds a long prompt, so the meter
    // and the error name the same 922,000 tokens.
    const astra = modelChoices(snapshot).find((m) => m.id === "gpt-6.3-astra");
    if (!astra) throw new Error("gpt-6.3-astra missing");
    expect(meterFor(astra, at(950_000, 0))).toEqual({
      over: true,
      tokens: 950_000,
      limit: 922_000,
      of: "maximum input",
      inputOnly: true,
    });
    const draft: DraftWorkload = {
      lines: [
        {
          ...emptyLine(),
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 1,
          inputTokens: 950_000,
          outputTokens: 0,
        },
      ],
    };
    expect(contextErrors(draft, [astra])["lines.0.inputTokens"]).toContain(
      "maximum input of 922,000 tokens",
    );
  });

  it("never shows it for a model whose window is unknown, and counts an emptied field as nothing", () => {
    expect(meterFor(model({}), at(10_000_000, 0))).toBeNull();
    expect(
      meterFor(model({ contextWindow: 1_000 }), at(Number.NaN, 300)),
    ).toMatchObject({ over: false, tokens: 300 });
  });
});
