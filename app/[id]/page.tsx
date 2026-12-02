import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Markdown from "@/components/Markdown";
import { env } from "@/lib/env";
import { noteDescription } from "@/lib/excerpt";
import { isNoteId, PLACEHOLDER_ID } from "@/lib/ids";
import { formatDate, getNote } from "@/lib/notes";

type NoteProps = { params: Promise<{ id: string }> };

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return [{ id: PLACEHOLDER_ID }];
}

async function loadNote(id: string) {
  if (!isNoteId(id)) notFound();
  const note = await getNote(id);
  if (!note) notFound();
  return note;
}

export async function generateMetadata({
  params,
}: NoteProps): Promise<Metadata> {
  const { id } = await params;
  const note = isNoteId(id) ? await getNote(id) : null;
  if (!note) return { title: "This note isn't available" };

  const description = noteDescription(note.markdown, note.title);
  const url = `${env.FOLIO_PUBLIC_URL}/${id}`;

  return {
    title: note.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: note.title,
      description,
      url,
      siteName: "Folio",
      modifiedTime: note.updatedAt,
    },
    twitter: {
      card: "summary_large_image",
      title: note.title,
      description,
    },
  };
}

export default async function NotePage({ params }: NoteProps) {
  const { id } = await params;
  const note = await loadNote(id);

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-5 pt-14 pb-20 sm:px-8 sm:pt-20 sm:pb-24"
    >
      <article>
        <header className="mb-10 border-b border-white/10 pb-8">
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance wrap-break-word text-white sm:text-4xl">
            {note.title}
          </h1>
          <p className="mt-3 text-sm text-neutral-400">
            Updated{" "}
            <time dateTime={note.updatedAt}>{formatDate(note.updatedAt)}</time>
          </p>
        </header>
        <Markdown content={note.markdown} />
      </article>
    </main>
  );
}
