"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Wordmark from "@/components/site/Wordmark";
import Container from "@/components/site/Container";

const NAV = [
  { label: "Photo Lab", href: "/photo-lab" },
  { label: "AI restoration", href: "/#restoration" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/#faq" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  // Only decides which link to show ("Log in" or "Dashboard"), so it just
  // checks whether Supabase's session cookie exists. This avoids shipping the
  // ~220 KB Supabase client on every public page. It is NOT an auth check: the
  // dashboard verifies the session on the server.
  useEffect(() => {
    const ref = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").match(/^https:\/\/([^.]+)\./)?.[1];
    const name = ref ? `sb-${ref}-auth-token` : "-auth-token";
    const has = document.cookie.split(/;\s*/).some((c) => {
      const key = c.split("=")[0];
      return ref ? key === name || key.startsWith(`${name}.`) : key.includes(name);
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of an external value on mount
    setSignedIn(has);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur-sm">
      <Container className="flex h-[68px] items-center justify-between">
        <Wordmark />

        <nav aria-label="Main" className="hidden items-center gap-9 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[15px] text-graphite-soft underline-offset-[6px] transition-colors hover:text-graphite hover:underline"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <Link
            href={signedIn ? "/dashboard" : "/login"}
            className="text-[15px] text-graphite-soft transition-colors hover:text-graphite"
          >
            {signedIn ? "Dashboard" : "Log in"}
          </Link>
          <Link
            href="/photo-lab"
            className="bg-graphite px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
          >
            Open the Photo Lab
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="cursor-pointer border border-graphite/30 px-3.5 py-2 font-mono text-xs uppercase tracking-[0.14em] text-graphite md:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
      </Container>

      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-[68px] bottom-0 z-50 overflow-y-auto bg-paper md:hidden">
          <Container className="flex flex-col py-6">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="border-b border-rule py-5 font-display text-4xl text-graphite"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={signedIn ? "/dashboard" : "/login"}
              onClick={() => setOpen(false)}
              className="border-b border-rule py-5 font-display text-4xl text-graphite-soft"
            >
              {signedIn ? "Dashboard" : "Log in"}
            </Link>
            <Link
              href="/photo-lab"
              onClick={() => setOpen(false)}
              className="mt-8 bg-graphite px-6 py-4 text-center text-base font-semibold text-paper"
            >
              Open the Photo Lab
            </Link>
          </Container>
        </div>
      )}
    </header>
  );
}
