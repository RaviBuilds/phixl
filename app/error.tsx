"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center bg-[#f5f0e6] px-6 text-center text-[#1d1a15]">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#877e70]">Something broke</p>
      <h1 className="mt-4 font-display text-5xl">That didn&rsquo;t work.</h1>
      <p className="mt-4 max-w-md text-[#5a5348]">
        An unexpected error occurred. Nothing you uploaded or paid for was lost. Please try again.
      </p>
      <div className="mt-8 flex gap-3">
        <button
          onClick={() => unstable_retry()}
          className="cursor-pointer bg-[#1d1a15] px-6 py-3 text-sm font-semibold text-[#f5f0e6] hover:bg-[#7b2230]"
        >
          Try again
        </button>
        <Link href="/" className="border border-[#1d1a15]/30 px-6 py-3 text-sm font-semibold">
          Home
        </Link>
      </div>
    </main>
  );
}
