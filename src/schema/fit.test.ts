import { expect, it } from "vitest";
import { overLimit } from "./fit";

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
