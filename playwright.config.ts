import { defineConfig } from "@playwright/test";
import postgres from "postgres";

// The suite needs a real Postgres with the migrations applied; without one,
// stop here instead of building the app and failing test by test.
if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set: start a local Postgres (docker run -d --name rightsize-e2e-pg -e POSTGRES_PASSWORD=e2e -p 5544:5432 postgres:17), then run `DATABASE_URL=postgres://postgres:e2e@localhost:5544/postgres npm run db:migrate` and `npm run test:e2e` with the same DATABASE_URL.",
  );
  process.exit(1);
}

// Tests create and delete reports: only ever in a Postgres on this machine.
// The URL must name its host itself (postgres.js falls back to PGHOST) and
// carry no host or hostaddr parameter; then the hosts the driver will really
// use (it also takes comma-separated lists and socket paths) must all be local.
function isLocalDatabase(raw: string): boolean {
  const url = URL.parse(raw);
  if (
    !url?.hostname ||
    url.searchParams.has("host") ||
    url.searchParams.has("hostaddr")
  )
    return false;
  try {
    const { host, path } = postgres(raw).options;
    return (
      !path &&
      host.length > 0 &&
      host.every((h) => ["localhost", "127.0.0.1", "::1"].includes(h))
    );
  } catch {
    return false;
  }
}
if (!isLocalDatabase(process.env.DATABASE_URL)) {
  console.error(
    "DATABASE_URL must name one or more hosts on this machine (localhost, 127.0.0.1 or ::1) in the URL itself, with no host or hostaddr parameter and no socket path, because the suite creates and deletes reports in that database; see e2e/CLAUDE.md for a local one.",
  );
  process.exit(1);
}

const PORT = 3491;
const DOWN_PORT = 3492;
const site = `http://localhost:${PORT}`;

// The no-keys setup, whatever .env.local holds (a variable already set wins
// over .env files): the AI helper is switched off, the report limiter fails
// open, no email is sent, and share links point at this server.
const env = {
  NEXT_PUBLIC_SITE_URL: site,
  NEXT_TELEMETRY_DISABLED: "1",
  AI_GATEWAY_API_KEY: "",
  INTAKE_MODEL: "",
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
  RESEND_API_KEY: "",
  EMAIL_FROM: "",
};

export default defineConfig({
  testDir: "e2e",
  // Removes the build's ID, so a later plain `npm run start` cannot serve
  // this build (its links point at :3491).
  globalTeardown: "./e2e/teardown.ts",
  forbidOnly: !!process.env.CI,
  // Reduced motion: blocks that rise in as they scroll into view (and
  // MagicBento's tiles) are then shown at once, so sizes and positions are
  // measured at rest, not mid-transition at 0.97 scale.
  use: {
    baseURL: site,
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
      testIgnore: /layout\.spec\.ts/,
    },
    {
      name: "phone",
      use: {
        browserName: "chromium",
        viewport: { width: 375, height: 667 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
      testMatch: /layout\.spec\.ts/,
    },
  ],
  // Started one after the other: the second reuses the first one's build.
  webServer: [
    {
      command: `npm run build && npm run start -- -p ${PORT}`,
      url: site,
      env: { ...env, DATABASE_URL: process.env.DATABASE_URL },
      timeout: 180_000,
    },
    {
      // Same build, but its database is a closed local port: every read and
      // write fails the way an outage does.
      command: `npm run start -- -p ${DOWN_PORT}`,
      url: `http://localhost:${DOWN_PORT}`,
      env: { ...env, DATABASE_URL: "postgres://e2e@127.0.0.1:9/closed" },
    },
  ],
});
