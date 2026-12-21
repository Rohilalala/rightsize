import { expect, test } from "vitest";
import config from "../next.config";

// next dev logs every Server Function call with its arguments by default:
// a lead's email and company, a workload's labels. Nothing typed may reach a
// log, so this must stay off (next-config-js/logging.md, "Server Functions").
test("next dev never logs Server Function arguments", () => {
  const logging = config.logging;
  expect(logging === false || logging?.serverFunctions === false).toBe(true);
});
