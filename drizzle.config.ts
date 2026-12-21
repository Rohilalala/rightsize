import { defineConfig } from "drizzle-kit";

// `generate` needs no database; `migrate` reads DATABASE_URL from the environment.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
