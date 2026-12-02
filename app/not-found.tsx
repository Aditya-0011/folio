import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "This note isn't available",
};

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-24 text-center sm:px-8"
    >
      <p className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium tracking-wide text-violet-300">
        404
      </p>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-balance text-white sm:text-3xl">
        This note isn&apos;t available
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-pretty text-neutral-400">
        It may have been unpublished, or the link might be incomplete. Check the
        address and try again.
      </p>
      <Link
        href="/"
        prefetch={false}
        className="mt-8 inline-flex min-h-10 items-center rounded-md border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm font-medium text-violet-300 transition-colors hover:border-violet-500/60 hover:bg-violet-500/20 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
      >
        Go Home
      </Link>
    </main>
  );
}
