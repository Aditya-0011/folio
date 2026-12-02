import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import * as v from "valibot";

import { isNoteId, noteTag, PLACEHOLDER_ID } from "@/lib/ids";
import { getObject } from "@/lib/r2";

const noteSchema = v.object({
  v: v.literal(1),
  title: v.string(),
  updated_at: v.pipe(
    v.string(),
    v.check((value) => !Number.isNaN(Date.parse(value))),
  ),
  markdown: v.string(),
});

export type Note = {
  title: string;
  updatedAt: string;
  markdown: string;
};

export async function getNote(id: string): Promise<Note | null> {
  "use cache";
  cacheLife("max");
  cacheTag(noteTag(id));

  if (!isNoteId(id) || id === PLACEHOLDER_ID) return null;

  const body = await getObject(`notes/${id}.json`);
  if (body === null) return null;

  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    console.error(`Published note ${id} is not valid JSON`);
    return null;
  }

  const parsed = v.safeParse(noteSchema, data);
  if (!parsed.success) {
    console.error(`Published note ${id} has an unexpected shape`);
    return null;
  }

  return {
    title: parsed.output.title.trim() || "Untitled",
    updatedAt: new Date(parsed.output.updated_at).toISOString(),
    markdown: parsed.output.markdown,
  };
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatDate(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
