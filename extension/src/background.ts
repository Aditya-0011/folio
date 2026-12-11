import {
  FOLIO_NOTEPAD_URL,
  FOLIO_ORIGIN,
  LIMITS,
  cleanInput,
  type AddResult,
  type Clip,
  type ClipInput,
  type DeliverMessage,
} from "./shared";

const QUEUE_KEY = "queue";
const MENU_ID = "send-to-folio";
const BADGE_COLOR = "#8b5cf6";
const DONE_BADGE_MS = 1500;
const MATCH = `${new URL(FOLIO_ORIGIN).protocol}//${new URL(FOLIO_ORIGIN).hostname}/*`;

let lock: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = lock.then(task, task);
  lock = run.catch(() => undefined);
  return run;
}

function isClip(value: unknown): value is Clip {
  if (typeof value !== "object" || value === null) return false;
  const clip = value as Record<string, unknown>;
  return (
    typeof clip.id === "string" &&
    typeof clip.createdAt === "number" &&
    typeof clip.url === "string" &&
    typeof clip.title === "string" &&
    typeof clip.selection === "string" &&
    typeof clip.note === "string"
  );
}

async function readQueue(): Promise<Clip[]> {
  const data = await chrome.storage.local.get(QUEUE_KEY);
  const queue: unknown = data[QUEUE_KEY];
  return Array.isArray(queue) ? queue.filter(isClip) : [];
}

function enqueue(input: ClipInput): Promise<Clip> {
  return locked(async () => {
    const queue = await readQueue();
    if (queue.length >= LIMITS.queue) {
      throw new Error(
        "Too many clips are waiting. Open Folio to let them land first.",
      );
    }
    const clip: Clip = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    queue.push(clip);
    await chrome.storage.local.set({ [QUEUE_KEY]: queue });
    return clip;
  });
}

function dequeue(ids: string[]): Promise<number> {
  return locked(async () => {
    const drop = new Set(ids);
    const queue = (await readQueue()).filter((clip) => !drop.has(clip.id));
    await chrome.storage.local.set({ [QUEUE_KEY]: queue });
    return queue.length;
  });
}

async function showCount() {
  const count = (await readQueue()).length;
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : "" });
}

async function flashDone() {
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({ text: "✓" });
  setTimeout(() => void showCount(), DONE_BADGE_MS);
}

function isNotepad(tab: chrome.tabs.Tab): boolean {
  if (tab.id === undefined || !tab.url) return false;
  try {
    const url = new URL(tab.url);
    return url.origin === FOLIO_ORIGIN && url.pathname === "/";
  } catch {
    return false;
  }
}

async function notepadTabs(prefer?: number): Promise<chrome.tabs.Tab[]> {
  const tabs = (await chrome.tabs.query({ url: MATCH })).filter(isNotepad);
  return tabs.sort(
    (a, b) =>
      Number(b.id === prefer) - Number(a.id === prefer) ||
      (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0),
  );
}

async function deliver(tabId: number, clips: Clip[]): Promise<string[]> {
  const message: DeliverMessage = { type: "deliver", clips };
  try {
    const response: unknown = await chrome.tabs.sendMessage(tabId, message);
    const ids = (response as { ids?: unknown } | undefined)?.ids;
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

let pumping = false;
let pumpAgain = false;

async function pump(prefer?: number): Promise<void> {
  if (pumping) {
    pumpAgain = true;
    return;
  }
  pumping = true;
  try {
    do {
      pumpAgain = false;
      const queue = await readQueue();
      if (queue.length === 0) break;
      for (const tab of await notepadTabs(prefer)) {
        const ids = await deliver(tab.id as number, queue);
        if (ids.length > 0) {
          const left = await dequeue(ids);
          if (left > 0) pumpAgain = true;
          break;
        }
      }
    } while (pumpAgain);
  } finally {
    pumping = false;
    await showCount();
  }
}

async function add(input: ClipInput): Promise<AddResult> {
  try {
    const clip = await enqueue(input);
    await pump();
    const queue = await readQueue();
    const delivered = !queue.some((item) => item.id === clip.id);
    if (delivered) await flashDone();
    return { ok: true, delivered, queued: queue.length };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Couldn't save the clip.",
    };
  }
}

async function openNotepad() {
  const [tab] = await notepadTabs();
  if (tab?.id !== undefined) {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId !== undefined) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    return;
  }
  await chrome.tabs.create({ url: FOLIO_NOTEPAD_URL });
}

function fromPopup(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    typeof sender.url === "string" &&
    sender.url.startsWith(chrome.runtime.getURL("popup.html"))
  );
}

function fromNotepad(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    sender.tab !== undefined &&
    isNotepad(sender.tab)
  );
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const type = (message as { type?: unknown } | null)?.type;

  if (type === "ready" && fromNotepad(sender)) {
    void pump(sender.tab?.id);
    return false;
  }

  if (!fromPopup(sender)) return false;

  if (type === "add") {
    const input = cleanInput((message as { clip?: unknown }).clip);
    if (!input) {
      sendResponse({ ok: false, error: "Add a link, a selection or a note." });
      return false;
    }
    void add(input).then(sendResponse);
    return true;
  }

  if (type === "status") {
    void readQueue().then((queue) => sendResponse({ queued: queue.length }));
    return true;
  }

  if (type === "open") {
    void openNotepad().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Send to Folio",
      contexts: ["page", "selection", "link"],
    });
  });
  void showCount();
});

chrome.runtime.onStartup.addListener(() => {
  void showCount();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  const linkText = (info as { linkText?: string }).linkText;
  const isLink = Boolean(info.linkUrl) && !info.selectionText;
  const input = cleanInput({
    url: isLink ? info.linkUrl : (tab?.url ?? info.pageUrl),
    title: isLink ? (linkText ?? info.linkUrl ?? "") : (tab?.title ?? ""),
    selection: info.selectionText ?? "",
    note: "",
  });
  if (input) void add(input);
});
