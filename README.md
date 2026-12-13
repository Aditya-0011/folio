# Folio

The public, read-only site for published Folio notes at `https://folio.adityapunmiya.com/<id>`, plus a notepad at `/` that keeps everything in the visitor's browser.

[![React Version](https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4.3-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)

## Overview

Users with the `tools.folio-publish` permission can publish non-encrypted Folio notes from the Tools app. The Go Tools service writes a snapshot of the note to the admin's private Cloudflare R2 bucket and then asks this site to refresh its cache. This site only reads from R2 (with a read-only key) and renders the note as a standalone page. Anyone with the link can view it, and nothing is indexed by search engines.

## Architecture

This section explains the technologies and physical layout of the Folio site.

- **Framework**: Built with React 19 and Next.js 16 (App Router) with Cache Components, Partial Prefetching and the React Compiler
- **Package manager**: Managed and executed using `bun`
- **Runtime**: Runs on Bun on Vercel (`vercel.json` sets `bunVersion`), like the Portfolio
- **Styling**: Tailwind CSS v4 with `@tailwindcss/typography`, Inter loaded through `next/font`, and the dark, violet-accented Markdown look from the Tools app
- **Storage**: Reads `notes/<id>.json` from Cloudflare R2 over the S3 API, signed with SigV4 by `aws4fetch` (path-style, region `auto`)
- **Rendering**: Note pages are Server Components only. Markdown is rendered on the server with `react-markdown`, `remark-gfm` and `rehype-highlight`; raw HTML is skipped
- **Notepad**: `/` is a static page whose editor loads in the browser only (`next/dynamic` with `ssr: false`). It is built on Tiptap 3 (StarterKit, TableKit, task lists, placeholder and `@tiptap/markdown`), renders Markdown as you type or paste, and saves the note as Markdown in IndexedDB
- **Link previews**: `generateMetadata` adds Open Graph and Twitter tags for each note, and `app/[id]/opengraph-image.tsx` draws a 1200×630 PNG with `ImageResponse` from `next/og`. The image uses Inter Bold and Medium from `assets/fonts` (SIL Open Font License, see `assets/fonts/OFL.txt`), read from disk once per server
- **Caching**: Each note is read in a `use cache` function with `cacheLife("max")` and the tag `note:<id>`. The `[id]` route sets `ensureStatic = "navigation"`, so the first visit to a note renders it completely (and can still return a real `404`) and later visits are served from the cache. The Tools service calls `/api/revalidate` after every publish, update or unpublish, which runs `revalidateTag("note:<id>", { expire: 0 })` so the next visit renders fresh content. The Open Graph image reads the note through the same cached function, so it carries the same tag and is refreshed by the same call

### Project structure

- `app/page.tsx`: The notepad page
- `components/notepad/`: The notepad editor, its client-only loader, the IndexedDB store, the Markdown paste rule, the clip format for the Folio Clipper extension and its styles
- `extension/`: The Folio Clipper browser extension, built separately with `bun run extension:build` and excluded from the Next build, lint and Vercel upload
- `app/[id]/page.tsx`: The note page (title, "Updated" date, rendered Markdown) and its link preview metadata
- `app/[id]/opengraph-image.tsx`: The generated link preview image for a note
- `app/api/revalidate/route.ts`: Cache invalidation webhook for the Tools service
- `app/api/markdown/[id]/route.ts`: The Markdown version of a note (`text/markdown`)
- `app/not-found.tsx`: The "This note isn't available" page
- `app/robots.ts`: Allows crawling, while every page stays `noindex, nofollow`
- `app/favicon.ico`, `app/icon.ico`, `app/apple-icon.png`: The same icons as the Portfolio
- `components/Markdown.tsx`: Markdown renderer with safe images and external links
- `lib/`: Environment validation (Valibot), id helpers, the R2 client, the cached note reader, the Markdown to plain text excerpt for descriptions, and the font coverage check for the preview image
- `assets/fonts/`: Inter Bold and Medium, subset for the preview image, with the font license
- `proxy.ts`: Sends paths that are not a lowercase UUIDv4 straight to the not-found page, without touching R2 or the cache, and serves the Markdown version for `/<id>.md` or `Accept: text/markdown`
- `vercel.json`: Selects the Bun runtime on Vercel

### Object format

Each published note is stored as `notes/<id>.json`:

```json
{
  "v": 1,
  "title": "Note title",
  "updated_at": "2026-12-01T09:30:00Z",
  "markdown": "# Hello"
}
```

Objects that are missing, not valid JSON, or not in this shape are shown as not available.

## Features

This section outlines the capabilities of the Folio site.

- **Permanent links**: Notes are addressed by a random, lowercase UUIDv4 that never changes, even across unpublish and publish
- **Fast reads**: Notes are cached until the Tools service invalidates them, so R2 is only read after a change
- **Safe Markdown**: GitHub Flavored Markdown with syntax highlighting, no raw HTML, external links open with `rel="noopener noreferrer nofollow"`, and images load from any web address (`http` is upgraded to `https`) without sending a referrer, while relative image paths, which have nothing to point at here, render as their label
- **Private by default**: Every response sends `X-Robots-Tag: noindex, nofollow`, every page has a `noindex, nofollow` robots meta tag. `robots.txt` allows crawling on purpose: social preview bots (X, LinkedIn) only fetch pages robots.txt allows, and search engines must be able to fetch a page to see its `noindex`
- **Security headers**: A strict Content Security Policy (images from this site or any `https` address, no `unsafe-eval` in production), HSTS, `X-Frame-Options: DENY` and friends
- **No tracking**: No analytics. Note pages ship no client code beyond what Next.js ships; the notepad's editor loads only on `/`
- **Notepad**: Type or paste plain text or Markdown at `/` and it renders as you go (headings, lists, task lists, tables, code, quotes, links). Pasted plain text that looks like Markdown is parsed as Markdown; pasted HTML is reduced to the same safe set of elements, so scripts, images and embeds are dropped. Links open in a new tab with Ctrl or Cmd + click and carry `rel="noopener noreferrer nofollow"`. It also accepts clips from the Folio Clipper extension (`extension/`): clips are appended as Markdown, saved together with their ids in one IndexedDB transaction, and only then confirmed, so a retried delivery never adds a clip twice. The page only accepts these messages from its own window. The note autosaves to IndexedDB in this browser only (persistent storage is requested), stays in sync across tabs, and can be copied or downloaded as Markdown. `Ctrl`/`Cmd` + `S` saves immediately. Nothing is sent to a server
- **Link previews**: Shared links unfurl with the note title, a description made from the first 160 characters of the note's prose as plain text, skipping headings, code blocks, tables, rules and lines that are only links, such as a contact line (or "A note shared with Folio"), the update time and a generated image with the title, the "Updated" date and the Folio wordmark on the dark, violet background. Titles longer than three lines end with an ellipsis. Characters that Inter can't draw (such as emoji or CJK) are left out of the image, because `next/og` would otherwise download fallback fonts and emoji from Google Fonts and jsDelivr while rendering; a title with nothing left shows a generic Folio image. Missing notes get the generic image too, never an error
- **Markdown for agents and tools**: Every note is also available as plain Markdown at `/<id>.md` or through `Accept: text/markdown`, like the Portfolio's pages

## Platform routing

- `/`: The notepad (static page, editor loaded in the browser)
- `/<id>`: The published note, or a `404` "This note isn't available" page. Requests that prefer `text/markdown` in `Accept` get the Markdown version instead (`Vary: Accept`)
- `/<id>.md`: The note as Markdown (`# Title`, `_Updated <date>_`, then the note), with a `Link: rel="canonical"` header pointing at the HTML page. Uses the same cache as the HTML page
- `/<id>/opengraph-image`: The note's `1200×630` PNG preview, referenced from the page's `og:image` and `twitter:image` tags (with a build hash query string). It is not routed through the proxy, which only handles single-segment paths
- `/api/revalidate`: `POST` with `Authorization: Bearer <FOLIO_REVALIDATE_SECRET>` and `{"id":"<id>"}`. Returns `401` for a missing or wrong secret and `400` for an invalid body or id
- `/robots.txt`: Allows crawling (pages themselves are `noindex, nofollow`)

## Getting started

This section explains how to run the Folio site locally.

### Prerequisites

- [Bun](https://bun.sh/) to manage dependencies and run scripts
- An R2 bucket (or any S3-compatible endpoint) holding `notes/<id>.json` objects

### Configuration

Copy `.env.sample` to `.env` and fill in these variables. The app validates them at startup, and the build fails when one is missing.

| Variable                  | Description                                                                     | Required |
| :------------------------ | :------------------------------------------------------------------------------ | :------: |
| `R2_ACCOUNT_ID`           | Cloudflare account id, used to build the default R2 endpoint                    | **Yes**  |
| `R2_ACCESS_KEY_ID`        | Access key id of a read-only R2 API token                                       | **Yes**  |
| `R2_SECRET_ACCESS_KEY`    | Secret access key of that token                                                 | **Yes**  |
| `R2_BUCKET`               | Bucket that holds the published notes                                           | **Yes**  |
| `R2_ENDPOINT`             | Overrides `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`, for local testing |    No    |
| `FOLIO_PUBLIC_URL`        | This site's own public origin, used for canonical links and preview URLs        | **Yes**  |
| `HOME_URL`                | The site linked in the notepad's footer, e.g. the Portfolio                     | **Yes**  |
| `FOLIO_REVALIDATE_SECRET` | Shared secret (32+ characters) the Tools service sends to `/api/revalidate`     | **Yes**  |

### Running locally

Install dependencies and start the development server:

```bash
bun install
bun run dev
```

Open `http://localhost:3000` for the notepad, or `http://localhost:3000/<id>` for a published note.

### Lint and type-check

```bash
bun run lint
bunx --bun tsc --noEmit
bun run extension:typecheck
```

### Build for production

Build the app and start the Node server. It serves the revalidation route handler and the proxy, so it is not a static export:

```bash
bun run build
bun start
```

The build validates the environment, so copy `.env.sample` to `.env` and fill it in first. No notes are read from R2 during the build.
