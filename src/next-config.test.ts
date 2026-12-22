import { expect, test } from "vitest";
import { LIMITS } from "@/schema/workload";
import config from "../next.config";

// next dev logs every Server Function call with its arguments by default:
// a lead's email and company, a workload's labels. Nothing typed may reach a
// log, so this must stay off (next-config-js/logging.md, "Server Functions").
test("next dev never logs Server Function arguments", () => {
  const logging = config.logging;
  expect(logging === false || logging?.serverFunctions === false).toBe(true);
});

// The largest workload the form can send, well inside the Server Function
// body limit (1 MB unless set).
test("Server Function bodies are limited to 64 KB, far above any workload", () => {
  expect(config.experimental?.serverActions?.bodySizeLimit).toBe("64kb");
  const line = {
    id: "0".repeat(36),
    label: "x".repeat(LIMITS.label),
    modelId: "meta-models/Muse-Glimmer-30B",
    requestsPerMonth: LIMITS.requestsPerMonth,
    inputTokens: LIMITS.inputTokens,
    outputTokens: LIMITS.outputTokens,
    task: "summarisation",
    quality: "good_enough",
    cachedPrefixShare: 0.6,
    batchableShare: 1,
    usesCaching: false,
    usesBatch: false,
  };
  const body = JSON.stringify([{ lines: Array(LIMITS.lines).fill(line) }]);
  expect(Buffer.byteLength(body)).toBeLessThan((64 * 1024) / 10);
});
