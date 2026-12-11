import {
  CLIP_LIMITS as LIMITS,
  type Clip,
} from "../../components/notepad/clips";

declare const __FOLIO_ORIGIN__: string;

export const FOLIO_ORIGIN = __FOLIO_ORIGIN__;
export const FOLIO_NOTEPAD_URL = `${FOLIO_ORIGIN}/`;

export { LIMITS };
export type { Clip };

export type ClipInput = Pick<Clip, "url" | "title" | "selection" | "note">;

export type AddResult =
  | { ok: true; delivered: boolean; queued: number }
  | { ok: false; error: string };

export type PopupMessage =
  { type: "add"; clip: ClipInput } | { type: "status" } | { type: "open" };

export type ContentMessage = { type: "ready" };

export type DeliverMessage = { type: "deliver"; clips: Clip[] };

export function webUrl(value: string | undefined): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString().slice(0, LIMITS.url)
      : "";
  } catch {
    return "";
  }
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export function cleanInput(input: unknown): ClipInput | null {
  if (typeof input !== "object" || input === null) return null;
  const raw = input as Record<string, unknown>;
  const clip: ClipInput = {
    url: webUrl(typeof raw.url === "string" ? raw.url.trim() : ""),
    title: text(raw.title, LIMITS.title).trim(),
    selection: text(raw.selection, LIMITS.selection).trim(),
    note: text(raw.note, LIMITS.note).trim(),
  };
  return clip.url || clip.selection || clip.note ? clip : null;
}
