import { inspect } from "node:util";
import postgres from "postgres";
import { expect, test } from "vitest";
import { sslFor } from "@/server/db/tls";

const PEM = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
const OPT_IN = { DATABASE_TLS_ALLOW_UNVERIFIED: "true" };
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
  expect(sslFor(u, {})).toBe("verify-full");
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
    if (driver(u).verifies) expect(sslFor(u, OPT_IN)).toBe("verify-full");
  }
});

test("with a CA, the certificate is verified against it, even with the opt-in", () => {
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: PEM })).toEqual({ ca: PEM });
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: PEM, ...OPT_IN })).toEqual({
    ca: PEM,
  });
});

test("an empty CA counts as none", () => {
  expect(sslFor(REMOTE, { DATABASE_CA_CERT: "" })).toBe("verify-full");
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
  expect(sslFor(REMOTE, env)).toBe("verify-full");
});

test.each([
  "sslmode=verify-full",
  "sslmode=verify-ca",
  "sslmode=VERIFY-FULL",
  "ssl=verify-full",
  "sslrootcert=system",
  "sslrootcert=/etc/ssl/provider-ca.pem",
])("a URL asking for verification (%s) overrides the opt-in", (query) => {
  expect(sslFor(`${REMOTE}?${query}`, OPT_IN)).toBe("verify-full");
});

test.each([
  "verify-full",
  "verify-ca",
])("PGSSLMODE=%s overrides the opt-in", (mode) => {
  expect(sslFor(REMOTE, { ...OPT_IN, PGSSLMODE: mode })).toBe("verify-full");
});
