import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { truncate } from "@/lib/excerpt";
import { fontCoverage, keepCovered } from "@/lib/font-coverage";
import { isNoteId, PLACEHOLDER_ID } from "@/lib/ids";
import { formatDate, getNote } from "@/lib/notes";

export const alt = "Preview of a note shared with Folio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return [{ id: PLACEHOLDER_ID }];
}

const [interBold, interMedium] = await Promise.all([
  readFile(join(process.cwd(), "assets/fonts/Inter-Bold.ttf")),
  readFile(join(process.cwd(), "assets/fonts/Inter-Medium.ttf")),
]);

const titleCoverage = fontCoverage(interBold);

const fonts = [
  {
    name: "Inter",
    data: interBold,
    weight: 700 as const,
    style: "normal" as const,
  },
  {
    name: "Inter",
    data: interMedium,
    weight: 500 as const,
    style: "normal" as const,
  },
];

const BACKGROUND = "#0a0a0a";
const VIOLET = "#8b5cf6";
const VIOLET_LIGHT = "#a78bfa";

function Wordmark({ large = false }: { large?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: large ? 24 : 16,
      }}
    >
      <div
        style={{
          width: large ? 28 : 18,
          height: large ? 28 : 18,
          borderRadius: 9999,
          background: VIOLET,
          boxShadow: `0 0 32px ${VIOLET}`,
        }}
      />
      <div
        style={{
          fontSize: large ? 96 : 36,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          color: VIOLET_LIGHT,
        }}
      >
        Folio
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: BACKGROUND,
        backgroundImage:
          "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(139, 92, 246, 0.22), rgba(10, 10, 10, 0) 70%)",
        fontFamily: "Inter",
        color: "#ffffff",
      }}
    >
      <div style={{ display: "flex", height: 8, background: VIOLET }} />
      {children}
    </div>
  );
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const note = isNoteId(id) ? await getNote(id) : null;
  const title = note ? keepCovered(note.title, titleCoverage) : "";

  if (!note || !title) {
    return new ImageResponse(
      <Frame>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
          }}
        >
          <Wordmark large />
          <div style={{ fontSize: 36, fontWeight: 500, color: "#a3a3a3" }}>
            Notes shared with Folio
          </div>
        </div>
      </Frame>,
      { ...size, fonts },
    );
  }

  return new ImageResponse(
    <Frame>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px 72px",
        }}
      >
        <Wordmark />
        <div
          style={{
            display: "block",
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: "-0.025em",
            color: "#ffffff",
            lineClamp: 3,
            overflow: "hidden",
          }}
        >
          {truncate(title, 200)}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 32,
            fontWeight: 500,
            color: "#a3a3a3",
          }}
        >
          <div
            style={{
              width: 40,
              height: 4,
              borderRadius: 9999,
              background: VIOLET,
            }}
          />
          {`Updated ${formatDate(note.updatedAt)}`}
        </div>
      </div>
    </Frame>,
    { ...size, fonts },
  );
}
