"use client";

import { useSyncExternalStore } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import Link from "next/link";
import { CONSENT_KEY } from "@/lib/analytics";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-FXCFR0KDD2";
const CHANGE_EVENT = "phixl:consent-change";

type Choice = "granted" | "denied" | "undecided";

function readChoice(): Choice {
  try {
    const saved = window.localStorage.getItem(CONSENT_KEY);
    return saved === "granted" || saved === "denied" ? saved : "undecided";
  } catch {
    return "undecided";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * Loads Google Analytics ONLY after the visitor accepts. Until then no
 * analytics script is requested and no analytics cookie is set.
 *
 * The server snapshot is "denied" so the server render and first client render
 * match (nothing shown); the real choice is read right after hydration.
 */
export default function Analytics() {
  const choice = useSyncExternalStore<Choice>(subscribe, readChoice, () => "denied");

  const decide = (value: "granted" | "denied") => {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      /* storage blocked: the banner will simply return next visit */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  return (
    <>
      {choice === "granted" && <GoogleAnalytics gaId={GA_ID} />}
      {choice === "undecided" && (
        <div
          role="dialog"
          aria-label="Analytics preference"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl border border-white/15 bg-[#1d1a15] p-4 text-sm text-[#f5f0e6] shadow-2xl sm:inset-x-auto sm:bottom-5 sm:left-5"
        >
          <p className="leading-relaxed text-[#e6dfd0]">
            We&rsquo;d like to use anonymous analytics to see which pages are useful. Your photos are
            never part of it.{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-white">
              Privacy policy
            </Link>
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => decide("granted")}
              className="cursor-pointer bg-[#f5f0e6] px-4 py-2 text-xs font-semibold text-[#1d1a15] hover:bg-white"
            >
              Accept
            </button>
            <button
              onClick={() => decide("denied")}
              className="cursor-pointer border border-white/25 px-4 py-2 text-xs font-semibold text-[#f5f0e6] hover:bg-white/10"
            >
              No thanks
            </button>
          </div>
        </div>
      )}
    </>
  );
}
