import { inspect } from "node:util";
import postgres from "postgres";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { drizzleCredentials, sslFor } from "@/server/db/tls";

// postgres.js reads PGHOST, PGSSLMODE, PGSSL and other PG* variables; the
// developer's shell must not change what driver() reports.
beforeEach(() => {
  for (const key of Object.keys(process.env))
    if (key.startsWith("PG")) vi.stubEnv(key, undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const PEM = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
const OPT_IN = { DATABASE_TLS_ALLOW_UNVERIFIED: "true" };
const VERIFIED = { rejectUnauthorized: true };
const INVALID = new Error("DATABASE_URL is not a valid URL");
const MARK = "marker-7f3a";

// Built from parts, so no committed line looks like a URL with credentials.
const url = (userinfo: string, rest: string, scheme = "postgres") =>
  `${scheme}://${userinfo}${userinfo ? "@" : ""}${rest}`;
const REMOTE = url("u", "aws-0-eu-central-1.pooler.supabase.com:6543/db");

// Where and how postgres.js itself would connect, from its own parser.
// Creating a client opens no connection.
function driver(u: string) {
  const sql = postgres(u);
  return {
    hosts: sql.options.host.map((h) => h.toLowerCase()),
    verifies:
      typeof sql.options.ssl === "string"
        ? !["disable", "false", "allow", "prefer", "require"].includes(
            sql.options.ssl,
          )
        : !!sql.options.ssl,
  };
}

// Plain single-host URLs on this machine: the URL decides (no TLS unless it asks).
const LOCAL = [
  url("u", "localhost:5432/db"),
  url("u", "LOCALHOST/db", "postgresql"),
  url("u", "127.0.0.1:5432/db"),
  url("u", "[::1]:5432/db"),
  url("", "localhost/db"),
  url("evil.example", "localhost/db"), // the host is after the last `@`
  url("u", "localhost/db?sslmode=verify-full"),
];

// Unusual forms: treated as remote, so TLS is verified.
const REMOTE_FORMS = [
  REMOTE,
  url("a", "localhost@evil.example/db"), // several `@`: both parsers take the last
  url("u", "localhost,evil.example/db"), // host list
  url("u", "localhost/db?host=evil.example"), // `host` parameter wins in postgres.js
  "postgres:///db?host=/var/run/postgresql", // socket path
  "postgres:///db", // no host: postgres.js falls back to PGHOST or localhost
  url("u", "%6Cocalhost/db"), // postgres.js decodes it to localhost
  url("u", "[0:0:0:0:0:0:0:1]/db"), // not the literal [::1]
  url("u", "localhost./db"),
  url("u", "127.0.0.2/db"),
  url("u", "localhost.example.com/db"),
  `${REMOTE}?sslmode=disable`, // the URL cannot turn TLS off
];

// Forms on which the two parsers could disagree, or that no URL needs: rejected.
const REJECTED = [
  url("localhost:#x", `evil.example:5432/${MARK}`), // the reviewer's probe
  url("u", `localhost/${MARK}#frag`),
  url("localhost\\", `evil.example/${MARK}`),
  url("u", `localhost /${MARK}`),
  url("u", `local\thost/${MARK}`),
  ` ${url("u", `localhost/${MARK}`)}`,
  `${url("u", `localhost/${MARK}`)}\n`,
  url("u", `localhost/${MARK}\u0000`),
  url("u", `localhost:5432,localhost:5433/${MARK}`), // `new URL` cannot parse it
  url("u", `localhost:port/${MARK}`),
  url("u", `localhost/${MARK}`, "http"),
  `postgres:/localhost/${MARK}`,
  `not a url ${MARK}`,
];

test.each(LOCAL)("%s is local: the URL decides", (u) => {
  expect(sslFor(u, {})).toBeUndefined();
  expect(sslFor(u, { DATABASE_CA_CERT: PEM, ...OPT_IN })).toBeUndefined();
});

test.each(REMOTE_FORMS)("%s is remote: verified by default", (u) => {
  expect(sslFor(u, {})).toEqual(VERIFIED);
});

test.each(REJECTED)("%j is rejected without echoing it", (u) => {
  let thrown: unknown;
  try {
    sslFor(u, {});
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toEqual(INVALID);
  expect(inspect(thrown, { showHidden: true, depth: null })).not.toContain(
    MARK,
  );
});

test("no TLS is chosen unless every host postgres.js connects to is local", () => {
  for (const u of [...LOCAL, ...REMOTE_FORMS, ...REJECTED]) {
    let ssl: ReturnType<typeof sslFor>;
    try {
      ssl = sslFor(u, {});
    } catch {
      continue; // rejected
    }
    if (ssl) continue;
    for (const host of driver(u).hosts)
      expect(["localhost", "127.0.0.1", "::1"]).toContain(host);
  }
});

test("the opt-in never weakens a URL that postgres.js would verify", () => {
  const strict = [
    `${REMOTE}?sslmode=verify-full`,
    `${REMOTE}?ssl=true`,
    `${REMOTE}?sslmode=REQUIRE`, // not a mode postgres.js knows, so it verifies
    `${REMOTE}?sslrootcert=system`,
  ];
  for (const u of [...strict, ...REMOTE_FORMS]) {
    if (driver(u).verifies) expect(sslFor(u, OPT_IN)).toEqual(VERIFIED);
  }
});

test("with a CA, the certificate is verified against it, even with the opt-in", () => {
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: PEM })).toEqual({
    ca: PEM,
    ...VERIFIED,
  });
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: PEM, ...OPT_IN })).toEqual({
    ca: PEM,
    ...VERIFIED,
  });
});

// Node's default is off under this variable; only an explicit option stays on.
test("verification does not rest on NODE_TLS_REJECT_UNAUTHORIZED", () => {
  const env = { NODE_TLS_REJECT_UNAUTHORIZED: "0" };
  expect(sslFor(REMOTE, env)).toEqual(VERIFIED);
  expect(sslFor(REMOTE, { ...env, DATABASE_CA_CERT: PEM })).toEqual({
    ca: PEM,
    ...VERIFIED,
  });
});

test("an empty CA counts as none", () => {
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: "" })).toEqual(VERIFIED);
});

test('the opt-in, exactly "true", allows unverified TLS', () => {
  expect(sslFor(REMOTE, OPT_IN)).toBe("require");
  expect(sslFor(`${REMOTE}?sslmode=require`, OPT_IN)).toBe("require");
});

test.each([
  "TRUE",
  "1",
  "yes",
  "true ",
  "",
])("the opt-in set to %j keeps verification on", (value) => {
  const env = { DATABASE_TLS_ALLOW_UNVERIFIED: value };
  expect(sslFor(REMOTE, env)).toEqual(VERIFIED);
});

test.each([
  "sslmode=verify-full",
  "sslmode=verify-ca",
  "sslmode=VERIFY-FULL",
  "ssl=verify-full",
  "sslrootcert=system",
  "sslrootcert=/etc/ssl/provider-ca.pem",
])("a URL asking for verification (%s) overrides the opt-in", (query) => {
  expect(sslFor(`${REMOTE}?${query}`, OPT_IN)).toEqual(VERIFIED);
});

test.each([
  "PGSSLMODE",
  "PGSSL",
])("%s asking for verification overrides the opt-in", (name) => {
  for (const mode of ["verify-full", "verify-ca"])
    expect(sslFor(REMOTE, { ...OPT_IN, [name]: mode })).toEqual(VERIFIED);
  expect(sslFor(REMOTE, { ...OPT_IN, [name]: "require" })).toBe("require");
});

// postgres.js keeps the last of a repeated parameter; any occurrence that asks
// for verification is enough here.
test.each([
  "sslmode=verify-full&sslmode=require",
  "sslmode=require&sslmode=verify-full",
  "ssl=verify-full&ssl=require",
  "ssl=require&ssl=true",
])("a repeated parameter (%s) that asks for verification once wins", (q) => {
  expect(sslFor(`${REMOTE}?${q}`, OPT_IN)).toEqual(VERIFIED);
});

test("drizzle-kit gets a local URL whole and a remote one split with TLS", () => {
  const local = url("u", "localhost:5432/db");
  expect(drizzleCredentials(local, {})).toEqual({ url: local });
  const remote = url("app%2Fuser", "db.example.com:6543/my%20db");
  expect(drizzleCredentials(remote, {})).toEqual({
    host: "db.example.com",
    port: 6543,
    user: "app/user",
    password: undefined,
    database: "my db",
    ssl: VERIFIED,
  });
});

test("a stray % in the user or password is rejected without echoing it", () => {
  for (const userinfo of [`${MARK}%`, `u:${MARK}%zz`]) {
    let thrown: unknown;
    try {
      drizzleCredentials(url(userinfo, "db.example.com/db"), {});
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toEqual(INVALID);
    expect(inspect(thrown, { showHidden: true, depth: null })).not.toContain(
      MARK,
    );
  }
});
