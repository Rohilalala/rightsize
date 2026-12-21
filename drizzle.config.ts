import { defineConfig } from "drizzle-kit";
import { drizzleCredentials, UNVERIFIED_WARNING } from "./src/server/db/tls";

const url = process.env.DATABASE_URL;
// `generate` needs no database; `migrate` reads DATABASE_URL from the environment.
const dbCredentials = url ? drizzleCredentials(url, process.env) : { url: "" };
if ("ssl" in dbCredentials && dbCredentials.ssl === "require")
  console.warn(UNVERIFIED_WARNING);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials,
});
