import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

import { env } from "@/lib/env";
import { isNoteId, noteTag } from "@/lib/ids";

const MAX_BODY_BYTES = 1024;

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

const expected = digest(env.FOLIO_REVALIDATE_SECRET);

function authorized(header: string | null) {
  if (!header?.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice(7)), expected);
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return error(401, "Unauthorized");
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return error(400, "Invalid request body");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error(400, "Invalid request body");
  }

  const id =
    typeof body === "object" && body !== null && "id" in body
      ? body.id
      : undefined;
  if (!isNoteId(id)) {
    return error(400, "Invalid note id");
  }

  revalidateTag(noteTag(id), { expire: 0 });
  return Response.json({ revalidated: true, id });
}
