import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { expect, test } from "vitest";
import { config, proxy } from "./proxy";

const SITE = "https://rightsize.example";
const get = (path: string) => proxy(new NextRequest(`${SITE}${path}`));

test.each([
  "?mc_eid=FIRSTVISITOR",
  "?fbclid=a&utm_source=b",
])("a report asked for with %s is redirected to the plain URL", (query) => {
  const res = get(`/r/abcdefghijkl${query}`);
  expect(res.status).toBe(307);
  expect(getRedirectUrl(res)).toBe(`${SITE}/r/abcdefghijkl`);
});

test("a report asked for without a query passes through", () => {
  const res = get("/r/abcdefghijkl");
  expect(getRedirectUrl(res)).toBeNull();
  expect(res.headers.get("x-middleware-next")).toBe("1");
});

test.each([
  ["/r/abcdefghijkl", true],
  ["/r/abcdefghijkl/opengraph-image/card", false],
  ["/", false],
  ["/api/intake", false],
])("the proxy runs on %s: %s", (url, runs) => {
  expect(unstable_doesMiddlewareMatch({ config, url })).toBe(runs);
});
