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
// An object reaches tls.connect as it is, with `servername` set to the host and
// no `checkServerIdentity` override (src/socket.js `upgrade`), so Node checks
// the chain and the host name. `rejectUnauthorized: true` is spelled out
// because NODE_TLS_REJECT_UNAUTHORIZED=0 changes the default, which
// `"verify-full"` and a bare `{ ca }` rely on.
export function sslFor(
  url: string,
  env: Record<string, string | undefined>, // process.env
): undefined | "require" | { ca?: string; rejectUnauthorized: true } {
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
  if (env.DATABASE_CA_CERT)
    return { ca: env.DATABASE_CA_CERT, rejectUnauthorized: true };
  // Any occurrence of a repeated parameter counts (postgres.js keeps the
  // last, src/index.js:513), and PGSSL is postgres.js's alias (:562).
  const configVerifies =
    query.getAll("sslmode").some(asksToVerify) ||
    query.getAll("ssl").some(asksToVerify) ||
    asksToVerify(env.PGSSLMODE) ||
    asksToVerify(env.PGSSL) ||
    query.has("sslrootcert");
  if (env.DATABASE_TLS_ALLOW_UNVERIFIED === "true" && !configVerifies)
    return "require";
  return { rejectUnauthorized: true };
}

// drizzle-kit takes `ssl` only with separate fields, not with `url`
// (dbCredentials in node_modules/drizzle-kit/index.d.ts), so a remote URL is
// split here to apply the same TLS rule as the app; a local one goes whole.
// ponytail: query parameters of a remote URL are dropped; add fields if one is needed.
export function drizzleCredentials(
  url: string,
  env: Record<string, string | undefined>,
) {
  const ssl = sslFor(url, env); // rejects a bad URL first
  if (ssl === undefined) return { url };
  const u = new URL(url);
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      throw new Error(INVALID); // a stray %: not chained, it holds the value
    }
  };
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : undefined,
    user: decode(u.username) || undefined,
    password: decode(u.password) || undefined,
    database: decode(u.pathname.slice(1)),
    ssl,
  };
}
