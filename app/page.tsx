import type { Metadata } from "next";

import Notepad from "@/components/notepad/NotepadLoader";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Folio Notepad",
  description: "A notepad that keeps everything in your browser.",
};

export default function Home() {
  const home = new URL(env.HOME_URL);

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 sm:pt-10"
    >
      <h1 className="sr-only">Folio Notepad</h1>
      <Notepad />
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-neutral-500">
        <p>Everything stays in this browser. Nothing is sent to a server.</p>
        <a
          href={home.toString()}
          className="text-neutral-400 underline-offset-2 hover:text-violet-300 hover:underline"
        >
          {home.host}
        </a>
      </footer>
    </main>
  );
}
