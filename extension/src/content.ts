import {
  CLIPPER_SOURCE,
  NOTEPAD_SOURCE,
  type NotepadMessage,
} from "../../components/notepad/clips";
import type { Clip, ContentMessage, DeliverMessage } from "./shared";

const ACK_TIMEOUT_MS = 10000;

function fromPage(event: MessageEvent): NotepadMessage | null {
  if (event.source !== window || event.origin !== window.location.origin) {
    return null;
  }
  const data = event.data as Partial<NotepadMessage> | null;
  return data?.source === NOTEPAD_SOURCE ? (data as NotepadMessage) : null;
}

function post(message: Record<string, unknown>) {
  window.postMessage(
    { source: CLIPPER_SOURCE, ...message },
    window.location.origin,
  );
}

if (window.location.pathname === "/") {
  const waiting = new Map<string, (ids: string[]) => void>();
  let ready = false;

  window.addEventListener("message", (event) => {
    const message = fromPage(event);
    if (!message) return;
    if (message.type === "ready") {
      if (ready) return;
      ready = true;
      const hello: ContentMessage = { type: "ready" };
      void chrome.runtime.sendMessage(hello).catch(() => undefined);
      return;
    }
    if (message.type === "ack") {
      const resolve = waiting.get(message.requestId);
      if (!resolve) return;
      waiting.delete(message.requestId);
      resolve(
        Array.isArray(message.ids)
          ? message.ids.filter((id) => typeof id === "string")
          : [],
      );
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    const deliver = message as DeliverMessage;
    if (deliver?.type !== "deliver" || !Array.isArray(deliver.clips)) {
      return false;
    }
    if (!ready) {
      sendResponse({ ids: [] });
      return false;
    }
    const requestId = crypto.randomUUID();
    const timer = setTimeout(() => {
      waiting.delete(requestId);
      sendResponse({ ids: [] });
    }, ACK_TIMEOUT_MS);
    waiting.set(requestId, (ids) => {
      clearTimeout(timer);
      sendResponse({ ids });
    });
    const clips: Clip[] = deliver.clips;
    post({ type: "clips", requestId, clips });
    return true;
  });

  post({ type: "ping" });
}
