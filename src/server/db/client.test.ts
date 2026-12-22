import { afterEach, expect, test, vi } from "vitest";
import { UNVERIFIED_WARNING } from "@/server/db/tls";

// Next resolves `server-only` itself; Vitest cannot, so it is stubbed here.
vi.mock("server-only", () => ({}));
// No real client is ever created: these record what client.ts asks for.
const postgres = vi.hoisted(() =>
  vi.fn<(url: string, options: Record<string, unknown>) => object>(() => ({})),
);
vi.mock("postgres", () => ({ default: postgres }));
vi.mock("drizzle-orm/postgres-js", () => ({ drizzle: vi.fn(() => ({})) }));

const KEYS = [
  "DATABASE_URL",
  "DATABASE_CA_CERT",
  "DATABASE_TLS_ALLOW_UNVERIFIED",
  "PGSSLMODE",
];
// Sets exactly these database variables; the rest are unset.
function setEnv(env: Record<string, string>) {
  for (const key of KEYS) vi.stubEnv(key, env[key]);
}
// Built from parts, so no committed line looks like a URL with credentials.
const url = (host: string) => `postgres://u${"@"}${host}/db`;

// A fresh copy of the module, so its cached client starts empty.
async function fresh() {
  vi.resetModules();
  return import("@/server/db/client");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  postgres.mockClear();
});

test("importing the client reads no database setting and creates nothing", async () => {
  setEnv({ DATABASE_URL: url("db.example.com") });
  const reads: string[] = [];
  const env = process.env;
  process.env = new Proxy(env, {
    get: (target, key) => {
      if (typeof key === "string") reads.push(key);
      return Reflect.get(target, key);
    },
  });
  try {
    await fresh();
  } finally {
    process.env = env;
  }
  expect(reads.filter((k) => KEYS.includes(k))).toEqual([]);
  expect(postgres).not.toHaveBeenCalled();
});

test("with DATABASE_URL unset, db() throws exactly that and creates nothing", async () => {
  setEnv({});
  const { db } = await fresh();
  expect(() => db()).toThrow(new Error("DATABASE_URL is not set"));
  expect(postgres).not.toHaveBeenCalled();
});

test("unverified TLS warns once across several calls", async () => {
  setEnv({
    DATABASE_URL: url("db.example.com"),
    DATABASE_TLS_ALLOW_UNVERIFIED: "true",
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db } = await fresh();
  db();
  db();
  db();
  expect(warn).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledWith(UNVERIFIED_WARNING);
  expect(postgres).toHaveBeenCalledOnce();
  expect(postgres.mock.calls[0][1].ssl).toBe("require");
});

test.each([
  [
    "remote",
    { DATABASE_URL: url("db.example.com") },
    { rejectUnauthorized: true },
  ],
  [
    "remote with a CA",
    { DATABASE_URL: url("db.example.com"), DATABASE_CA_CERT: "PEM" },
    { ca: "PEM", rejectUnauthorized: true },
  ],
  [
    "remote, opt-in but PGSSLMODE=verify-full",
    {
      DATABASE_URL: url("db.example.com"),
      DATABASE_TLS_ALLOW_UNVERIFIED: "true",
      PGSSLMODE: "verify-full",
    },
    { rejectUnauthorized: true },
  ],
  ["local", { DATABASE_URL: url("localhost") }, undefined],
])("%s: no warning, and the client gets the decided TLS", async (_, env, ssl) => {
  setEnv(env);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db } = await fresh();
  db();
  db();
  expect(warn).not.toHaveBeenCalled();
  expect(postgres).toHaveBeenCalledOnce();
  expect(postgres.mock.calls[0][1].ssl).toEqual(ssl);
});
