import { describe, expect, it } from "vitest";
import { isGrounded, numbersIn } from "./grounding";

describe("numbersIn", () => {
  it.each([
    ["3,000", [3_000]],
    ["2.5", [2.5]],
    ["40k", [40_000]],
    ["200K", [200_000]],
    ["2.5m", [2_500_000]],
    ["3 million", [3_000_000]],
    ["1.2 billion", [1_200_000_000]],
    ["40 thousand", [40_000]],
    ["40 mil", [40]],
    ["40km", [40]],
    ["2 to 3 million", [2, 3_000_000, 2_000_000]],
    ["no digits here", []],
  ])("%s → %j", (text, expected) => {
    expect(numbersIn(text)).toEqual(expected);
  });
});

describe("isGrounded", () => {
  it.each([
    ["about 40k chats a month", 40_000],
    ["3,000 API calls a day", 90_000],
    ["3,000 calls a week", 12_857],
    ["2 to 3 million calls a month", 2_500_000],
    ["between 101 and 104 calls a month", 103], // midpoint 102.5, rounded
    ["200k tickets", 200_000],
    ["200k tickets", 6_000_000],
    ["40k chats, about 10 messages each", 400_000],
    ["40k users sending 5 messages a day", 6_000_000],
    ["2,000 agents send 15 requests a day on 20 working days", 600_000],
  ])("%s grounds %i", (text, value) => {
    expect(isGrounded(value, text)).toBe(true);
  });

  it.each([
    ["3,000 API calls a day", 3_001],
    ["40 mil", 40_000],
    ["about 40k chats a month", 1_600_000_000], // never a number times itself
    ["", 0],
    ["", 40_000],
    ["We run a support bot with a long system prompt", 1_500],
    [`${"1 ".repeat(60)}99999`, 99_999], // only the first 60 numbers count
  ])("%j does not ground %i", (text, value) => {
    expect(isGrounded(value, text)).toBe(false);
  });
});
