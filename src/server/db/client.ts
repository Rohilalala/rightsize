import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor, UNVERIFIED_WARNING } from "@/server/db/tls";

let instance: ReturnType<typeof drizzle> | undefined;

// Created on first use, so importing this module or building the app needs
// no DATABASE_URL and opens no connection.
export function db() {
  if (instance) return instance;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const ssl = sslFor(url, process.env);
  if (ssl === "require") console.warn(UNVERIFIED_WARNING); // once: db() caches
  // Options from node_modules/postgres/README.md:
  const client = postgres(url, {
    // Verified TLS unless the host is this machine; see db/tls.ts ("SSL").
    ssl,
    // "Connection poolers": Supabase's transaction pooler has no prepared
    // statements, which needs `prepare: false`.
    prepare: false,
    // Serverless: one connection per instance; the pooler does the pooling.
    max: 1,
    // "Connection timeout": close idle connections in a serverless environment.
    idle_timeout: 20,
    // "Connection poolers": Supavisor before 2.10 hangs on pipelined queries
    // (`max_pipeline: 1`), and `query_timeout` stops a silent pooler hanging us.
    // ponytail: drop max_pipeline once the pooler is known to be 2.10+.
    max_pipeline: 1,
    query_timeout: 10,
  });
  instance = drizzle({ client });
  return instance;
}
