export type Clip = {
  id: string;
  createdAt: number;
  url: string;
  title: string;
  selection: string;
  note: string;
};

export const CLIPPER_SOURCE = "folio-clipper";
export const NOTEPAD_SOURCE = "folio-notepad";

export const CLIP_LIMITS = {
  url: 2048,
  title: 300,
  selection: 20000,
  note: 20000,
  queue: 200,
} as const;

export type ClipperMessage =
  | { source: typeof CLIPPER_SOURCE; type: "ping" }
  | {
      source: typeof CLIPPER_SOURCE;
      type: "clips";
      requestId: string;
      clips: unknown[];
    };

export type NotepadMessage =
  | { source: typeof NOTEPAD_SOURCE; type: "ready" }
  | {
      source: typeof NOTEPAD_SOURCE;
      type: "ack";
      requestId: string;
      ids: string[];
    };

const LIMITS = CLIP_LIMITS;

function text(value: unknown, max: number): string | null {
  return typeof value === "string" ? value.slice(0, max) : null;
}

function webUrl(value: string): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

export function readClipperMessage(event: MessageEvent): ClipperMessage | null {
  if (event.source !== window || event.origin !== window.location.origin) {
    return null;
  }
  const data = event.data as Partial<ClipperMessage> | null;
  if (data?.source !== CLIPPER_SOURCE) return null;
  if (data.type === "ping") return { source: CLIPPER_SOURCE, type: "ping" };
  if (
    data.type === "clips" &&
    typeof data.requestId === "string" &&
    Array.isArray(data.clips)
  ) {
    return {
      source: CLIPPER_SOURCE,
      type: "clips",
      requestId: data.requestId,
      clips: data.clips.slice(0, LIMITS.queue),
    };
  }
  return null;
}

export function parseClip(value: unknown): Clip | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const id = text(raw.id, 64);
  const url = text(raw.url, LIMITS.url);
  const title = text(raw.title, LIMITS.title);
  const selection = text(raw.selection, LIMITS.selection);
  const note = text(raw.note, LIMITS.note);
  if (
    !id ||
    typeof raw.createdAt !== "number" ||
    !Number.isFinite(raw.createdAt) ||
    url === null ||
    title === null ||
    selection === null ||
    note === null
  ) {
    return null;
  }
  return {
    id,
    createdAt: raw.createdAt,
    url: webUrl(url),
    title: title.trim(),
    selection: selection.trim(),
    note: note.trim(),
  };
}

function escapeInline(value: string): string {
  return value.replace(/[\\`*_[\]<>|]/g, "\\$&");
}

function escapeLine(value: string): string {
  return escapeInline(value).replace(/^(\s*)([#>+-]|\d+[.)])/, "$1\\$2");
}

function linkTarget(url: string): string {
  return url.replace(/[()\s<>]/g, (char) => encodeURIComponent(char));
}

const DATE = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function clipMarkdown(clip: Clip): string {
  const when = DATE.format(clip.createdAt);
  const label = escapeInline(clip.title || clip.url || "Note");
  const heading = clip.url
    ? `**[${label}](${linkTarget(clip.url)})** · ${when}`
    : `**${label}** · ${when}`;
  const parts = [heading];
  if (clip.selection) {
    parts.push(
      clip.selection
        .split(/\r?\n/)
        .map((line) => (line.trim() ? `> ${escapeLine(line)}` : ">"))
        .join("\n"),
    );
  }
  if (clip.note) parts.push(clip.note);
  return parts.join("\n\n");
}
