import { rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { FullConfig } from "@playwright/test";

// The suite built into this checkout's .next with NEXT_PUBLIC_SITE_URL set to
// the test server. Without BUILD_ID, `next start` refuses to serve it.
export default async function teardown(config: FullConfig): Promise<void> {
  const root = dirname(config.configFile || "./playwright.config.ts");
  await rm(join(root, ".next", "BUILD_ID"), { force: true });
}
