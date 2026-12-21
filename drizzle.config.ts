import { defineConfig } from "drizzle-kit";
import { sslFor, UNVERIFIED_WARNING } from "./src/server/db/tls";

// drizzle-kit accepts `ssl` only with separate fields, not with `url`
// (dbCredentials in node_modules/drizzle-kit/index.d.ts), so the URL is split
// here to apply the same TLS rule as the app.
// ponytail: URL query parameters are dropped; pass them as fields if one is needed.
function credentials(url: string) {
  const ssl = sslFor(url, process.env); // rejects a bad URL first
  if (ssl === undefined) return { url }; // local: the URL decides, as in the app
  if (ssl === "require") console.warn(UNVERIFIED_WARNING);
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : undefined,
    user: decodeURIComponent(u.username) || undefined,
    password: decodeURIComponent(u.password) || undefined,
    database: decodeURIComponent(u.pathname.slice(1)),
    ssl,
  };
}

const url = process.env.DATABASE_URL;

// `generate` needs no database; `migrate` reads DATABASE_URL from the environment.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: url ? credentials(url) : { url: "" },
});
