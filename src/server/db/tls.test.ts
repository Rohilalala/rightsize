import { inspect } from "node:util";
import { expect, test } from "vitest";
import { sslFor } from "@/server/db/tls";

const PEM = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";

test.each([
  "postgres://u@localhost:5432/db",
  "postgresql://u@LOCALHOST/db",
  "postgres://u@127.0.0.1:5432/db",
  "postgres://u@[::1]:5432/db",
])("%s needs no TLS, even with a CA", (url) => {
  expect(sslFor(url, undefined)).toBe(false);
  expect(sslFor(url, PEM)).toBe(false);
});

test.each([
  "postgres://u@aws-0-eu-central-1.pooler.supabase.com:6543/postgres",
  "postgres://u@localhost.example.com/db",
  "postgres://u@127.0.0.2/db",
  // postgres.js connects to a `host` query parameter instead of the URL's host.
  "postgres://u@localhost/db?host=db.example.com",
  // No host: postgres.js falls back to PGHOST, which may be remote.
  "postgres:///db",
])("%s requires TLS", (url) => {
  expect(sslFor(url, undefined)).toBe("require");
});

test("with a CA, the certificate is verified against it", () => {
  expect(sslFor("postgres://u@db.example.com/db", PEM)).toEqual({
    ca: PEM,
  });
});

test("an empty CA counts as none", () => {
  expect(sslFor("postgres://u@db.example.com/db", "")).toBe("require");
});

test.each([
  "not a url marker-7f3a",
  "postgres://marker-7f3a@h1:5432,h2:5432/db",
])("a malformed URL throws without echoing it (%j)", (url) => {
  let thrown: unknown;
  try {
    sslFor(url, undefined);
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toEqual(new Error("DATABASE_URL is not a valid URL"));
  expect(inspect(thrown, { showHidden: true, depth: null })).not.toContain(
    "marker-7f3a",
  );
});
