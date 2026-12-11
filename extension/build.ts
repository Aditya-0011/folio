import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const VERSION = "1.0.0";
const DEFAULT_ORIGIN = "https://folio.adityapunmiya.com";
const GECKO_ID = "folio-clipper@adityapunmiya.com";

function folioOrigin(): string {
  const raw = process.env.FOLIO_ORIGIN ?? DEFAULT_ORIGIN;
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("FOLIO_ORIGIN must be https (or http://localhost)");
  }
  return url.origin;
}

const origin = folioOrigin();
const { protocol, hostname } = new URL(origin);
const match = `${protocol}//${hostname}/*`;

const icons = {
  "16": "icons/icon-16.png",
  "32": "icons/icon-32.png",
  "48": "icons/icon-48.png",
  "128": "icons/icon-128.png",
};

const base = {
  manifest_version: 3,
  name: "Folio Clipper",
  version: VERSION,
  description:
    "Send the current page, a selection and a note to your Folio notepad. Everything stays in your browser.",
  icons,
  action: {
    default_title: "Add to Folio",
    default_popup: "popup.html",
    default_icon: icons,
  },
  permissions: ["activeTab", "storage", "contextMenus", "scripting"],
  host_permissions: [match],
  content_scripts: [
    {
      matches: [match],
      js: ["content.js"],
      run_at: "document_idle",
    },
  ],
  commands: {
    _execute_action: {
      suggested_key: {
        default: "Ctrl+Shift+Period",
        mac: "Command+Shift+Period",
      },
      description: "Open Add to Folio",
    },
  },
};

const targets = {
  chrome: {
    ...base,
    minimum_chrome_version: "121",
    background: { service_worker: "background.js" },
  },
  firefox: {
    ...base,
    background: { scripts: ["background.js"] },
    browser_specific_settings: {
      gecko: {
        id: GECKO_ID,
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] },
      },
    },
  },
};

const root = import.meta.dir;
const dist = path.join(root, "dist");
await rm(dist, { recursive: true, force: true });

for (const [name, manifest] of Object.entries(targets)) {
  const out = path.join(dist, name);
  await mkdir(path.join(out, "icons"), { recursive: true });

  const result = await Bun.build({
    entrypoints: ["background.ts", "content.ts", "popup.ts"].map((file) =>
      path.join(root, "src", file),
    ),
    outdir: out,
    target: "browser",
    format: "iife",
    define: { __FOLIO_ORIGIN__: JSON.stringify(origin) },
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }

  await cp(path.join(root, "src", "popup.html"), path.join(out, "popup.html"));
  await cp(path.join(root, "src", "popup.css"), path.join(out, "popup.css"));
  for (const icon of Object.values(icons)) {
    await cp(path.join(root, icon), path.join(out, icon));
  }
  await writeFile(
    path.join(out, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  console.log(`Built ${name} for ${origin} in dist/${name}`);
}
