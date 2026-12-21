import { inspect } from "node:util";
import { expect, test } from "vitest";
import { sslFor } from "@/server/db/tls";

const PEM = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
const REMOTE = "postgres://u@aws-0-eu-central-1.pooler.supabase.com:6543/db";
const OPT_IN = { DATABASE_TLS_ALLOW_UNVERIFIED: "true" };

test.each([
  "postgres://u@localhost:5432/db",
  "postgresql://u@LOCALHOST/db",
  "postgres://u@127.0.0.1:5432/db",
  "postgres://u@[::1]:5432/db",
])("%s uses no TLS, whatever is configured", (url) => {
  expect(sslFor(url, {})).toBe(false);
  expect(sslFor(url, { DATABASE_CA_CERT: PEM, ...OPT_IN })).toBe(false);
});

test.each([
  REMOTE,
  "postgres://u@localhost.example.com/db",
  "postgres://u@127.0.0.2/db",
  // postgres.js connects to a `host` query parameter instead of the URL's host.
  "postgres://u@localhost/db?host=db.example.com",
  // No host: postgres.js falls back to PGHOST, which may be remote.
  "postgres:///db",
  // The URL cannot turn TLS off.
  `${REMOTE}?sslmode=disable`,
])("%s verifies against the system trust store by default", (url) => {
  expect(sslFor(url, {})).toBe("verify-full");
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
  "sslrootcert=system",
  "sslrootcert=/etc/ssl/provider-ca.pem",
])("a URL asking for verification (%s) overrides the opt-in", (query) => {
  expect(sslFor(`${REMOTE}?${query}`, OPT_IN)).toBe("verify-full");
});

test.each([
  "not a url marker-7f3a",
  "postgres://marker-7f3a@h1:5432,h2:5432/db",
])("a malformed URL throws without echoing it (%j)", (url) => {
  let thrown: unknown;
  try {
    sslFor(url, {});
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toEqual(new Error("DATABASE_URL is not a valid URL"));
  expect(inspect(thrown, { showHidden: true, depth: null })).not.toContain(
    "marker-7f3a",
  );
});
