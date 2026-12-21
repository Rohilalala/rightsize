// Pure, with no `server-only`, so drizzle.config.ts can use it too.

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The postgres.js `ssl` option for a database URL, decided here and not by the
// URL's `sslmode` (an explicit option wins over the URL in postgres.js).
// From node_modules/postgres/README.md, "SSL": "`require`, `prefer` and
// `allow` encrypt without checking the certificate"; an object is passed to
// Node's tls.connect, which verifies the chain against `ca` and the host name.
export function sslFor(
  url: string,
  ca: string | undefined,
): false | "require" | { ca: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Not chained to the parse error: that error carries the URL and its password.
    throw new Error("DATABASE_URL is not a valid URL");
  }
  // postgres.js connects to a `host` query parameter instead of the URL's host.
  const local =
    LOCAL.has(parsed.hostname.toLowerCase()) &&
    !parsed.searchParams.has("host");
  if (local) return false;
  // ponytail: without a CA the connection is encrypted but the server is not
  // verified; set DATABASE_CA_CERT to the provider's CA for full verification.
  return ca ? { ca } : "require";
}
