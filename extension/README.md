# Folio Clipper

A browser extension that sends the current page, any selected text and a note to the Folio notepad at `https://folio.adityapunmiya.com/`, without keeping a Folio tab open.

## Overview

Click the toolbar icon (or press the shortcut) to open a small popup. It is filled in with the current page's title and link, and with the selected text if there is any. Add a note and choose **Add to Folio**, or press `Ctrl` + `Enter` (`⌘` + `Enter` on a Mac). Right-click a page, a selection or a link and choose **Send to Folio** to send it without the popup.

Each clip lands at the end of the notepad as Markdown:

```markdown
**[Page title](https://example.com/page)** · 11 Dec 2026, 14:32

> selected text, if any

your note
```

## How delivery works

- Clips wait in the extension's own storage (`chrome.storage.local`). The toolbar badge shows how many are waiting, and a ✓ when a clip has landed.
- The background script is the only place that hands clips out. It sends the waiting clips to **one** open notepad tab at a time, in order.
- That tab appends them, saves them to its IndexedDB together with their ids in a single transaction, and only then confirms. The extension removes clips from its storage only after that confirmation, so a closed or crashed tab never loses one.
- Other open notepad tabs pick up the new text through the notepad's live tab sync. The notepad ignores clip ids it already has, so a retried delivery never adds a clip twice.
- If no notepad tab is open, clips stay queued and land the next time you open Folio. Up to 200 clips can wait.

The notepad only accepts clips posted by the extension's content script on its own page, and both sides check every field before using it.

## Keyboard shortcut

The default is `Ctrl` + `Shift` + `.` (`⌘` + `Shift` + `.` on a Mac). Browser extension shortcuts take priority over a web page's own shortcuts while the extension is installed, so if a site you use relies on the same keys, that site's shortcut stops working there. This combination was chosen because it is rarely used, and Chrome won't give an extension a shortcut the browser itself already uses. You can change or remove it at any time:

- **Chrome**: `chrome://extensions/shortcuts`
- **Firefox**: `about:addons`, the gear menu, then **Manage Extension Shortcuts**

`Ctrl` + `Enter` only works inside the popup, so it never affects other pages.

## Privacy

Folio Clipper collects nothing and has no server. Clips live in the extension's storage until they reach your Folio notepad, which keeps them in your browser's IndexedDB. Neither ever leaves your browser. Each installation, browser and browser profile has its own queue and its own notepad.

Permissions:

- `activeTab`: read the current tab's title, link and selection, only when you open the popup or use the menu
- `scripting`: read the selected text on that tab, under the same `activeTab` rule
- `contextMenus`: the **Send to Folio** menu item
- `storage`: the queue of clips waiting for Folio
- Host access to `folio.adityapunmiya.com` only: deliver clips to the notepad

## Architecture

- **Build**: `build.ts` bundles the TypeScript with `bun build` and writes a Manifest V3 build for each browser into `extension/dist/chrome` and `extension/dist/firefox`
- **Chrome**: a background service worker, Chrome 121 or later
- **Firefox**: a background script, Firefox 140 or later, with no data collection declared

### Project structure

- `src/background.ts`: The queue, delivery to the notepad, the context menu and the badge
- `src/content.ts`: Runs on the Folio notepad page and passes clips and confirmations between the page and the extension
- `src/popup.html`, `src/popup.css`, `src/popup.ts`: The **Add to Folio** popup
- `src/shared.ts`: Message types and input checks; the clip type and limits come from the notepad's `components/notepad/clips.ts`, so both sides agree
- `icons/`: The icon as SVG and the PNG sizes the manifests use
- `build.ts`: The build and both manifests

## Getting started

### Prerequisites

- [Bun](https://bun.sh/) to manage dependencies and run scripts

### Build

The extension lives inside the Folio project and uses its dependencies. From `UI/Folio`:

```bash
bun install
bun run extension:build
bun run extension:typecheck
```

`FOLIO_ORIGIN` points a build at another Folio, such as a local one (`FOLIO_ORIGIN=http://localhost:3000 bun run extension:build`). It defaults to `https://folio.adityapunmiya.com`.

### Install for yourself

- **Chrome**: open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `extension/dist/chrome`
- **Firefox**: open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `extension/dist/firefox/manifest.json`. A temporary add-on is removed when Firefox closes; a permanent install needs the add-on signed through addons.mozilla.org

### Publish

- **Chrome Web Store**: zip the contents of `extension/dist/chrome` and upload it (one-time developer fee)
- **Firefox Add-ons**: zip the contents of `extension/dist/firefox` and upload it (free; listed or self-distributed)

Both stores ask for a privacy statement. The Privacy section above is accurate as written.
