// Pure, with no `server-only`, so drizzle.config.ts can use it too.

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const UNVERIFIED_WARNING =
  "Database TLS: the server certificate is NOT verified (DATABASE_TLS_ALLOW_UNVERIFIED=true)";

// The postgres.js `ssl` option for a database URL. An explicit option replaces
// the URL's `sslmode` (node_modules/postgres/src/index.js, parseOptions), so the
// decision is made here, and a URL that asks for verification keeps it.
// README "SSL": "`require` … encrypt[s] without checking the certificate, and
// `verify-full` … checks it against the system's certificate authorities".
// Both `"verify-full"` and `{ ca }` reach tls.connect with `servername` set to
// the host and no `rejectUnauthorized` or `checkServerIdentity` override
// (src/socket.js), so Node verifies the chain and the host name.
export function sslFor(
  url: string,
  env: Record<string, string | undefined>, // process.env: DATABASE_CA_CERT, DATABASE_TLS_ALLOW_UNVERIFIED
): false | "verify-full" | "require" | { ca: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Not chained to the parse error: that error carries the URL and its password.
    throw new Error("DATABASE_URL is not a valid URL");
  }
  const query = parsed.searchParams;
  // postgres.js connects to a `host` query parameter instead of the URL's host.
  if (LOCAL.has(parsed.hostname.toLowerCase()) && !query.has("host"))
    return false;
  if (env.DATABASE_CA_CERT) return { ca: env.DATABASE_CA_CERT };
  const sslmode = query.get("sslmode")?.toLowerCase();
  const urlVerifies =
    sslmode === "verify-full" ||
    sslmode === "verify-ca" ||
    query.has("sslrootcert");
  if (env.DATABASE_TLS_ALLOW_UNVERIFIED === "true" && !urlVerifies)
    return "require";
  return "verify-full";
}
