import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f5f0e6] px-6 text-center text-[#1d1a15]">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#877e70]">Error 404</p>
      <h1 className="mt-4 font-display text-5xl sm:text-6xl">This page has gone missing.</h1>
      <p className="mt-4 max-w-md text-[#5a5348]">
        The link may be old, or the page may have moved. The photographs, at least, are safe.
      </p>
      <Link
        href="/"
        className="mt-8 bg-[#1d1a15] px-6 py-3 text-sm font-semibold text-[#f5f0e6] hover:bg-[#7b2230]"
      >
        Back to the homepage
      </Link>
    </main>
  );
}
