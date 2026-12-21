// Pure, with no `server-only`, so drizzle.config.ts can use it too.

export const UNVERIFIED_WARNING =
  "Database TLS: the server certificate is NOT verified (DATABASE_TLS_ALLOW_UNVERIFIED=true)";

const INVALID = "DATABASE_URL is not a valid URL";

// Characters on which `new URL` and postgres.js split a URL differently
// (postgres.js ends the host only at `/` or `?`), or that a connection
// string never needs unencoded: `#`, `\`, whitespace, control characters.
const UNSAFE = /[#\\\s\p{Cc}]/u;

// A plain single-host URL on this machine: one optional userinfo without `@`,
// `,`, `/`, `?`, then exactly localhost, 127.0.0.1 or [::1], an optional port,
// then path or query. Anything else is treated as remote.
const LOCAL_URL =
  /^postgres(?:ql)?:\/\/(?:[\w.~%!$&'()*+;=:-]*@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:[/?].*)?$/i;

// postgres.js verifies for any mode but these (src/socket.js `secureOptions`;
// "disable" and "false" turn TLS off). Compared as postgres.js does, by exact case.
const UNVERIFIED_MODES = new Set([
  "disable",
  "false",
  "allow",
  "prefer",
  "require",
]);
const asksToVerify = (mode: string | null | undefined) =>
  !!mode && !UNVERIFIED_MODES.has(mode);

// The postgres.js `ssl` option for a database URL. An explicit option replaces
// the URL's `sslmode`, `ssl` and PGSSLMODE (src/index.js, parseOptions), so
// the decision is made here; `undefined` leaves a local URL to decide itself.
// README "SSL": "`require` … encrypt[s] without checking the certificate, and
// `verify-full` … checks it against the system's certificate authorities".
// Both `"verify-full"` and `{ ca }` reach tls.connect with `servername` set to
// the host and no `rejectUnauthorized` or `checkServerIdentity` override
// (src/socket.js), so Node verifies the chain and the host name.
export function sslFor(
  url: string,
  env: Record<string, string | undefined>, // process.env
): undefined | "verify-full" | "require" | { ca: string } {
  if (UNSAFE.test(url) || !/^postgres(?:ql)?:\/\//i.test(url))
    throw new Error(INVALID);
  let query: URLSearchParams;
  try {
    query = new URL(url).searchParams;
  } catch {
    // Not chained to the parse error: that error carries the URL and its password.
    throw new Error(INVALID);
  }
  // postgres.js connects to a `host` query parameter instead of the URL's host.
  if (LOCAL_URL.test(url) && !query.has("host")) return undefined;
  if (env.DATABASE_CA_CERT) return { ca: env.DATABASE_CA_CERT };
  const configVerifies =
    asksToVerify(query.get("sslmode")) ||
    asksToVerify(query.get("ssl")) ||
    asksToVerify(env.PGSSLMODE) ||
    query.has("sslrootcert");
  if (env.DATABASE_TLS_ALLOW_UNVERIFIED === "true" && !configVerifies)
    return "require";
  return "verify-full";
}
