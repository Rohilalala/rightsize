import { describe, expect, it } from "vitest";
import { isGrounded, isStated, numbersIn } from "./grounding";

describe("numbersIn", () => {
  it.each([
    ["3,000", [3_000]],
    ["2.5", [2.5]],
    ["40k", [40_000]],
    ["200K", [200_000]],
    ["2.5m", [2_500_000]],
    ["1.2M", [1_200_000]],
    ["3bn", [3_000_000_000]],
    ["3 million", [3_000_000]],
    ["1.2 billion", [1_200_000_000]],
    ["40 thousand", [40_000]],
    ["40 mil", [40]],
    ["40km", [40]],
    ["9B parameters", [9]], // "b" alone is not read as billion
    ["2 to 3 million", [2, 3_000_000, 2_000_000]],
    ["2k to 3 million", [2_000, 3_000_000]], // an already-scaled end keeps its own scale
    ["5 teams, 3 million calls", [5, 3_000_000]], // not a range: no scale carried over
    ["between 1,000 and 2,000", [1_000, 2_000]],
    ["GPT-4-class models on gpt-4o and Qwen3.5", []], // digits inside names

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
    ["200 agents send 15 requests per shift, 3 shifts a day", 270_000],
    ["500k requests a year", 41_667],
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
    ["We moved off GPT-4", 4],
    ["We moved off GPT-4", 120],
  ])("%j does not ground %i", (text, value) => {
    expect(isGrounded(value, text)).toBe(false);
  });
});

describe("isStated", () => {
  const team =
    "Our 5-person team uses Claude Sonnet 4.6 for 3,000 code reviews a month, 2 or 3 calls per review.";
  const staff =
    "250 employees use GPT-4o mini, about 10 questions per person per day.";

  it.each([
    ["about 2k tokens of context", 2_000],
    ["between 1,000 and 2,000 tokens", 1_500],
    ["4k to 6k tokens", 5_000],
    ["1,000-2,000 tokens", 1_500],
    [team, 3_000],
  ])("%j states %i", (text, value) => {
    expect(isStated(value, text)).toBe(true);
  });

  it.each([
    [team, 150],
    [team, 300],
    [team, 6_000],
    [staff, 1_000],
    [staff, 1_200],
    [staff, 2_500],
    [staff, 10_000],
    ["We moved off GPT-4", 4],
    ["We moved off GPT-4", 120],
    ["We moved off GPT-4", 4_000],
    ["24/7 support, 60% of chats", 168],
    ["24/7 support, 60% of chats", 720],
    ["24/7 support, 60% of chats", 1_800],
    ["1,000 reviews, 2,000 tokens each", 1_500], // two numbers, not a range
    ["prompts of 1,000 and 2,000 tokens", 1_500], // "and" without "between"
    ["split between 1,000 calls, 3,000 tokens each", 2_000], // "between" without "and"
    [team, 3_001], // within 0.5 only
    ["", 0],
  ])("%j does not state %i", (text, value) => {
    expect(isStated(value, text)).toBe(false);
  });
});
