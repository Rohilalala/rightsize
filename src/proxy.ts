import { type NextRequest, NextResponse } from "next/server";

// Next puts the first request's query string (a mailing or ad click ID) into
// the cached report page that every later reader gets. A rewrite does not help:
// the page is still rendered with the URL as it was asked for. So the visitor
// is sent to the plain URL; the report reads no query.
export function proxy(request: NextRequest) {
  if (!request.nextUrl.search) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: "/r/:id" };
