import { expect, it } from "vitest";
import { bindingLimit, overLimit } from "./fit";

const size = (inputTokens: number, outputTokens: number) => ({
  inputTokens,
  outputTokens,
});

it("fits a request at exactly the window, and none past it", () => {
  const m = { contextWindow: 1_000 };
  expect(overLimit(m, size(600, 400))).toBeNull();
  expect(overLimit(m, size(600, 401))).toEqual({
    tokens: 1_001,
    limit: 1_000,
    of: "context window",
    inputOnly: false,
  });
});

it("counts only input where the page gives the window as an input limit", () => {
  const m = { contextWindow: 1_000, contextIsInputLimit: true };
  expect(overLimit(m, size(1_000, 5_000))).toBeNull();
  expect(overLimit(m, size(1_001, 0))).toEqual({
    tokens: 1_001,
    limit: 1_000,
    of: "input limit",
    inputOnly: true,
  });
});

it("checks a published input cap before the window", () => {
  const m = { contextWindow: 1_000_000, maxInputTokens: 922_000 };
  expect(overLimit(m, size(922_000, 1_000))).toBeNull();
  expect(overLimit(m, size(922_001, 0))).toEqual({
    tokens: 922_001,
    limit: 922_000,
    of: "maximum input",
    inputOnly: true,
  });
});

it("lets any request fit a model with no published limits", () => {
  expect(overLimit({}, size(10_000_000, 10_000_000))).toBeNull();
});

it("names the limit that binds a request: the one it is over, else the one it is nearest", () => {
  // GPT-6.3 Astra's shape: a 1,050,000-token window and a 922,000 input cap.
  const m = { contextWindow: 1_050_000, maxInputTokens: 922_000 };
  expect(bindingLimit(m, size(950_000, 0))).toEqual({
    tokens: 950_000,
    limit: 922_000,
    of: "maximum input",
    inputOnly: true,
  });
  // 400,000 is 43% of the cap and 38% of the window: the cap binds.
  expect(bindingLimit(m, size(400_000, 400))?.of).toBe("maximum input");
  // Mostly output: the window binds.
  expect(bindingLimit(m, size(1_000, 190_000))).toEqual({
    tokens: 191_000,
    limit: 1_050_000,
    of: "context window",
    inputOnly: false,
  });
  expect(bindingLimit({ contextWindow: 1_000 }, size(10, 10))?.of).toBe(
    "context window",
  );
  expect(bindingLimit({}, size(10, 10))).toBeNull();
});
