"use client";

import dynamic from "next/dynamic";

const Notepad = dynamic(() => import("@/components/notepad/Notepad"), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 flex-col">
      <div className="-mx-5 mb-6 border-b border-white/10 px-5 py-3 sm:-mx-8 sm:px-8">
        <p className="min-h-8 content-center text-xs text-neutral-500">
          Loading…
        </p>
      </div>
      <div className="min-h-[60dvh]" />
    </div>
  ),
});

export default function NotepadLoader() {
  return <Notepad />;
}
