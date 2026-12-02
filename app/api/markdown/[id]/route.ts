import type { NextRequest } from "next/server";

import { env } from "@/lib/env";
import { isNoteId } from "@/lib/ids";
import { formatDate, getNote } from "@/lib/notes";

function markdownResponse(body: string, status: number, headers: Headers) {
  const encoded = new TextEncoder().encode(body);
  headers.set("Content-Type", "text/markdown; charset=utf-8");
  headers.set("Content-Length", encoded.byteLength.toString());
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Vary", "Accept");
  return new Response(encoded, { status, headers });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const note = isNoteId(id) ? await getNote(id) : null;

  if (!note) {
    return markdownResponse(
      "# This note isn't available\n",
      404,
      new Headers({ "Cache-Control": "no-store" }),
    );
  }

  const body = `# ${note.title}\n\n_Updated ${formatDate(note.updatedAt)}_\n\n${note.markdown.trimEnd()}\n`;
  return markdownResponse(
    body,
    200,
    new Headers({
      "Cache-Control": "public, max-age=0, must-revalidate",
      Link: `<${env.FOLIO_PUBLIC_URL}/${id}>; rel="canonical"`,
    }),
  );
}
