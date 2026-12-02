import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { env } from "@/lib/env";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.FOLIO_PUBLIC_URL),
  title: {
    default: "Folio",
    template: "%s",
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  referrer: "strict-origin-when-cross-origin",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a0a0a",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="fixed top-0 left-0 z-100 -translate-y-full rounded-br-lg bg-violet-500 px-4 py-2 text-sm font-bold text-white transition-transform duration-200 focus:translate-y-0"
        >
          Skip to content
        </a>
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(ellipse_at_top,rgb(139_92_246/0.12),transparent_70%)]"
        />
        {children}
      </body>
    </html>
  );
}
