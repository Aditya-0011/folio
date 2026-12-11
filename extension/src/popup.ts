import { webUrl, type AddResult, type PopupMessage } from "./shared";

const CLOSE_DELAY_MS = 900;

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const form = element<HTMLFormElement>("form");
const title = element<HTMLInputElement>("title");
const url = element<HTMLInputElement>("url");
const selectionField = element<HTMLLabelElement>("selection-field");
const selection = element<HTMLTextAreaElement>("selection");
const note = element<HTMLTextAreaElement>("note");
const status = element<HTMLParagraphElement>("status");
const queued = element<HTMLSpanElement>("queued");
const add = element<HTMLButtonElement>("add");
const open = element<HTMLButtonElement>("open");
const hint = document.querySelector<HTMLSpanElement>(".hint");

function send<T>(message: PopupMessage): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

function setStatus(text: string, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
}

async function readSelection(tabId: number): Promise<string> {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => window.getSelection()?.toString() ?? "",
    });
    return typeof result?.result === "string" ? result.result.trim() : "";
  } catch {
    return "";
  }
}

async function showQueued() {
  try {
    const { queued: count } = await send<{ queued: number }>({
      type: "status",
    });
    queued.textContent = count > 0 ? `${count} waiting for Folio` : "";
  } catch {
    queued.textContent = "";
  }
}

async function prefill() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const link = webUrl(tab?.url);
  if (link) {
    url.value = link;
    title.value = tab?.title ?? "";
  }
  if (link && tab?.id !== undefined) {
    const text = await readSelection(tab.id);
    if (text) {
      selection.value = text;
      selectionField.hidden = false;
    }
  }
}

async function submit() {
  if (add.disabled) return;
  add.disabled = true;
  setStatus("Saving…");
  try {
    const result = await send<AddResult>({
      type: "add",
      clip: {
        url: url.value,
        title: title.value,
        selection: selectionField.hidden ? "" : selection.value,
        note: note.value,
      },
    });
    if (!result.ok) {
      setStatus(result.error, true);
      add.disabled = false;
      return;
    }
    setStatus(
      result.delivered
        ? "Added to Folio."
        : "Saved. It lands in Folio the next time you open it.",
    );
    setTimeout(() => window.close(), CLOSE_DELAY_MS);
  } catch {
    setStatus("Couldn't reach the extension. Try again.", true);
    add.disabled = false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void submit();
});

form.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    void submit();
  }
});

open.addEventListener("click", () => {
  void send({ type: "open" }).finally(() => window.close());
});

if (hint && /Mac|iPhone|iPad/.test(navigator.platform)) {
  hint.textContent = "⌘ + Enter";
}

note.focus();
void prefill();
void showQueued();
