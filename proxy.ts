import { NextResponse, type NextRequest } from "next/server";

import { appendVaryAccept, preferredType } from "@/lib/accept";
import { isNoteId } from "@/lib/ids";

function rewriteToMarkdown(request: NextRequest, id: string) {
  const url = request.nextUrl.clone();
  url.pathname = `/api/markdown/${id}`;
  url.search = "";
  return NextResponse.rewrite(url);
}

export function proxy(request: NextRequest) {
  const segment = request.nextUrl.pathname.slice(1);

  if (segment.endsWith(".md")) {
    const id = segment.slice(0, -3);
    if (
      isNoteId(id) &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return rewriteToMarkdown(request, id);
    }
    return NextResponse.rewrite(new URL("/_/not-found", request.url));
  }

  if (!isNoteId(segment)) {
    return NextResponse.rewrite(new URL("/_/not-found", request.url));
  }

  const isInternal =
    request.headers.has("next-action") ||
    request.headers.has("rsc") ||
    request.headers.has("next-router-state-tree") ||
    request.headers.has("next-router-prefetch") ||
    request.headers.get("accept")?.includes("text/x-component");

  if (
    !isInternal &&
    (request.method === "GET" || request.method === "HEAD") &&
    preferredType(request.headers.get("Accept")) === "text/markdown"
  ) {
    const response = rewriteToMarkdown(request, segment);
    appendVaryAccept(response.headers);
    return response;
  }

  const response = NextResponse.next();
  appendVaryAccept(response.headers);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/|api/|robots\\.txt$|favicon\\.ico$|icon\\.ico$|apple-icon\\.png$)[^/]+)",
  ],
};
