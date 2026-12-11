"use client";

import { useEffect, useRef, useState } from "react";
import {
  EditorContent,
  useEditor,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";

import {
  NOTEPAD_SOURCE,
  clipMarkdown,
  parseClip,
  readClipperMessage,
  type Clip,
} from "@/components/notepad/clips";
import { MarkdownPaste } from "@/components/notepad/markdown-paste";
import {
  readDelivered,
  readNote,
  requestPersistence,
  writeNote,
} from "@/components/notepad/store";

import "@/components/markdown.css";
import "@/components/notepad/notepad.css";

type Status = "loading" | "saved" | "saving" | "error";

const SAVE_DELAY = 400;
const CHANNEL = "folio-notepad";
const CLEAR_CONFIRM_MS = 3000;

const STATUS_LABEL: Record<Status, string> = {
  loading: "Loading…",
  saved: "Saved in this browser",
  saving: "Saving…",
  error: "Couldn't save in this browser",
};

const extensions = [
  StarterKit.configure({
    link: {
      openOnClick: false,
      markdownLinks: true,
      HTMLAttributes: {
        target: "_blank",
        rel: "noopener noreferrer nofollow",
      },
    },
  }),
  TableKit.configure({ table: { resizable: false } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({
    placeholder: "Type or paste anything. Markdown renders as you type.",
  }),
  Markdown,
  MarkdownPaste,
];

function downloadName() {
  const date = new Date().toISOString().slice(0, 10);
  return `notepad-${date}.md`;
}

function openLink(editor: Editor, event: MouseEvent) {
  if (!(event.metaKey || event.ctrlKey)) return false;
  const href = editor.getAttributes("link").href as string | undefined;
  if (!href) return false;
  window.open(href, "_blank", "noopener,noreferrer");
  return true;
}

type TimerRef = { current: number | null };
type ChannelRef = { current: BroadcastChannel | null };
type StampRef = { current: number };
type SyncMessage =
  | { type: "doc"; from: string; at: number; doc: JSONContent }
  | { type: "hello"; from: string };

const TAB_ID = crypto.randomUUID();

function commit(
  editor: Editor,
  timer: TimerRef,
  setStatus: (status: Status) => void,
  deliveredIds?: string[],
): Promise<boolean> {
  if (timer.current !== null) {
    window.clearTimeout(timer.current);
    timer.current = null;
  }
  return writeNote(
    { markdown: editor.getMarkdown(), updatedAt: Date.now() },
    deliveredIds,
  ).then(
    () => {
      setStatus("saved");
      return true;
    },
    () => {
      setStatus("error");
      return false;
    },
  );
}

function appendClips(editor: Editor, clips: Clip[]) {
  const markdown = clips.map(clipMarkdown).join("\n\n");
  if (editor.isEmpty) {
    editor.commands.setContent(markdown, { contentType: "markdown" });
    return;
  }
  editor.commands.insertContentAt(editor.state.doc.content.size, markdown, {
    contentType: "markdown",
    updateSelection: false,
  });
}

function postToClipper(message: Record<string, unknown>) {
  window.postMessage(
    { source: NOTEPAD_SOURCE, ...message },
    window.location.origin,
  );
}

function rawIds(raw: unknown[]): string[] {
  return raw
    .map((item) => (item as { id?: unknown } | null)?.id)
    .filter((id): id is string => typeof id === "string");
}

function broadcast(
  editor: Editor,
  frame: TimerRef,
  channel: ChannelRef,
  stamp: StampRef,
) {
  if (frame.current !== null || !channel.current) return;
  frame.current = window.requestAnimationFrame(() => {
    frame.current = null;
    const at = Date.now();
    stamp.current = at;
    postDoc(editor, channel, at);
  });
}

function postDoc(editor: Editor, channel: ChannelRef, at: number) {
  const message: SyncMessage = {
    type: "doc",
    from: TAB_ID,
    at,
    doc: editor.getJSON(),
  };
  channel.current?.postMessage(message);
}

function cancelFrame(frame: TimerRef) {
  if (frame.current === null) return;
  window.cancelAnimationFrame(frame.current);
  frame.current = null;
}

function replaceContent(
  editor: Editor,
  content: JSONContent | string,
  markdown: boolean,
) {
  const { from, to } = editor.state.selection;
  editor.commands.setContent(content, {
    emitUpdate: false,
    ...(markdown ? { contentType: "markdown" as const } : {}),
  });
  if (!editor.isFocused) return;
  const size = editor.state.doc.content.size;
  editor.commands.setTextSelection({
    from: Math.min(from, size),
    to: Math.min(to, size),
  });
}

export default function Notepad() {
  const [status, setStatus] = useState<Status>("loading");
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const timer = useRef<number | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const frame = useRef<number | null>(null);
  const stamp = useRef(0);
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    editable: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-neutral prose-invert markdown-body max-w-none min-h-[60dvh] wrap-break-word focus:outline-none prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-violet-400 prose-a:underline-offset-2 prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-white/10 prose-pre:bg-neutral-900 prose-blockquote:border-violet-500/60 prose-hr:border-white/10 prose-th:text-left",
        "aria-label": "Notepad",
        spellcheck: "true",
      },
      handleClick: (_view, _pos, event) =>
        editorRef.current ? openLink(editorRef.current, event) : false,
    },
    onUpdate: ({ editor: current }) => {
      broadcast(current, frame, channel, stamp);
      setStatus("saving");
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(
        () => void commit(current, timer, setStatus),
        SAVE_DELAY,
      );
    },
  });

  useEffect(() => {
    if (!editor) return;
    editorRef.current = editor;
    let cancelled = false;
    let ready = false;
    let receiving: Promise<void> = Promise.resolve();

    const receive = (requestId: string, raw: unknown[]) => {
      receiving = receiving.then(async () => {
        if (cancelled) return;
        const clips = raw
          .map(parseClip)
          .filter((clip): clip is Clip => clip !== null)
          .sort((a, b) => a.createdAt - b.createdAt);
        try {
          const delivered = await readDelivered();
          const fresh = clips.filter((clip) => !delivered.has(clip.id));
          if (fresh.length > 0) {
            appendClips(editor, fresh);
            const saved = await commit(editor, timer, setStatus, [
              ...delivered,
              ...fresh.map((clip) => clip.id),
            ]);
            if (!saved) return;
          }
          postToClipper({ type: "ack", requestId, ids: rawIds(raw) });
        } catch {
          setStatus("error");
        }
      });
    };

    const onClipper = (event: MessageEvent) => {
      if (!ready) return;
      const message = readClipperMessage(event);
      if (!message) return;
      if (message.type === "ping") postToClipper({ type: "ready" });
      else receive(message.requestId, message.clips);
    };
    window.addEventListener("message", onClipper);

    const load = async () => {
      try {
        const note = await readNote();
        if (cancelled) return;
        if (note?.markdown && note.updatedAt > stamp.current) {
          replaceContent(editor, note.markdown, true);
          stamp.current = note.updatedAt;
        }
        setStatus("saved");
      } catch {
        if (!cancelled) setStatus("error");
      }
      if (cancelled) return;
      const hello: SyncMessage = { type: "hello", from: TAB_ID };
      channel.current?.postMessage(hello);
      editor.setEditable(true, false);
      ready = true;
      postToClipper({ type: "ready" });
      editor.commands.focus("end");
      requestPersistence();
    };
    void load();

    const bc =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(CHANNEL);
    channel.current = bc;
    if (bc) {
      bc.onmessage = (event: MessageEvent<SyncMessage>) => {
        const message = event.data;
        if (message.from === TAB_ID) return;
        if (message.type === "hello") {
          if (stamp.current > 0) postDoc(editor, channel, stamp.current);
          return;
        }
        if (message.at <= stamp.current) return;
        stamp.current = message.at;
        replaceContent(editor, message.doc, false);
      };
    }

    const flush = () => {
      if (timer.current !== null) void commit(editor, timer, setStatus);
    };
    const catchUp = () => {
      void readNote().then((note) => {
        if (cancelled || !note || note.updatedAt <= stamp.current) return;
        if (timer.current !== null) return;
        stamp.current = note.updatedAt;
        if (note.markdown !== editor.getMarkdown()) {
          replaceContent(editor, note.markdown, true);
        }
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
      else catchUp();
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void commit(editor, timer, setStatus);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      flush();
      cancelFrame(frame);
      bc?.close();
      channel.current = null;
      editorRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", onClipper);
    };
  }, [editor]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  useEffect(() => {
    if (!confirmClear) return;
    const id = window.setTimeout(
      () => setConfirmClear(false),
      CLEAR_CONFIRM_MS,
    );
    return () => window.clearTimeout(id);
  }, [confirmClear]);

  const copy = async () => {
    if (!editor) return;
    try {
      await navigator.clipboard.writeText(editor.getMarkdown());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    if (!editor) return;
    const blob = new Blob([editor.getMarkdown()], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName();
    link.click();
    URL.revokeObjectURL(url);
  };

  const clear = () => {
    if (!editor) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    editor.commands.clearContent(true);
    void commit(editor, timer, setStatus);
    editor.commands.focus();
  };

  const ready = status !== "loading";
  const buttonClass =
    "inline-flex min-h-8 items-center rounded-md border border-white/10 px-3 text-xs font-medium text-neutral-300 transition-colors hover:border-violet-500/50 hover:bg-violet-500/10 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:pointer-events-none disabled:opacity-50";

  return (
    <div className="flex flex-1 flex-col">
      <div className="sticky top-0 z-10 -mx-5 mb-6 flex flex-wrap items-center gap-2 border-b border-white/10 bg-neutral-950/80 px-5 py-3 backdrop-blur-sm sm:-mx-8 sm:px-8">
        <p
          role="status"
          aria-live="polite"
          className={
            status === "error"
              ? "mr-auto text-xs text-red-400"
              : "mr-auto text-xs text-neutral-500"
          }
        >
          {STATUS_LABEL[status]}
        </p>
        <button
          type="button"
          className={buttonClass}
          onClick={() => void copy()}
          disabled={!ready}
        >
          {copied ? "Copied" : "Copy Markdown"}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={download}
          disabled={!ready}
        >
          Download .md
        </button>
        <button
          type="button"
          className={
            confirmClear
              ? `${buttonClass} border-red-500/60 text-red-300 hover:border-red-500 hover:bg-red-500/10 hover:text-red-200`
              : buttonClass
          }
          onClick={clear}
          disabled={!ready}
        >
          {confirmClear ? "Confirm Clear" : "Clear"}
        </button>
      </div>
      <EditorContent editor={editor} className="flex flex-1 flex-col" />
    </div>
  );
}
