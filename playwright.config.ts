import { defineConfig } from "@playwright/test";

// The suite needs a real Postgres with the migrations applied; without one,
// stop here instead of building the app and failing test by test.
if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set: start a local Postgres (docker run -d --name rightsize-e2e-pg -e POSTGRES_PASSWORD=e2e -p 5544:5432 postgres:17), then run `DATABASE_URL=postgres://postgres:e2e@localhost:5544/postgres npm run db:migrate` and `npm run test:e2e` with the same DATABASE_URL.",
  );
  process.exit(1);
}

// Tests create and delete reports: never against a database on another host.
const dbHost = URL.parse(process.env.DATABASE_URL)?.hostname ?? "";
if (!["localhost", "127.0.0.1", "[::1]"].includes(dbHost)) {
  console.error(
    "DATABASE_URL must point at a Postgres on this machine (localhost, 127.0.0.1 or ::1), because the suite creates and deletes reports in it; see e2e/CLAUDE.md for a local one.",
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
  use: { baseURL: site, trace: "retain-on-failure" },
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
