// lib/anon/session.ts
// ----------------------------------------------------------------------------
// The signed anonymous session.
//
// A visitor with no account still needs a stable, tamper-proof identity so the
// server (never the browser) can decide whether a free restoration is still
// available. The cookie is HttpOnly + SameSite=Lax + signed with a server
// secret, so it can be deleted by the user but never forged into a different
// identity. Because a cleared cookie would otherwise reset the quota, the IP
// hash is counted as a second, independent quota key.
// ----------------------------------------------------------------------------
import type { NextRequest, NextResponse } from "next/server";
import {
  getAnonSecret,
  hashIdentifier,
  newAnonId,
  signValue,
  verifySignedValue,
} from "@/lib/anon/crypto";

export const ANON_COOKIE_NAME = "phixl_anon";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days

export interface AnonIdentity {
  anonId: string;
  ipHash: string;
  /** Raw IP is used for Turnstile only and is never persisted. */
  ip: string | null;
  isNewSession: boolean;
}

/** Best-effort client IP behind a proxy/CDN. */
export function resolveClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    null
  );
}

/**
 * Resolve (or mint) the anonymous identity for this request.
 * Returns null when no signing secret is configured — the caller must then
 * refuse to spend AI compute rather than run unprotected.
 */
export function resolveAnonIdentity(request: NextRequest): AnonIdentity | null {
  const secret = getAnonSecret();
  if (!secret) return null;

  const cookie = request.cookies.get(ANON_COOKIE_NAME)?.value;
  const verified = verifySignedValue(cookie, secret);

  const anonId = verified ?? newAnonId();
  const ip = resolveClientIp(request);

  return {
    anonId,
    ipHash: hashIdentifier(ip ?? "unknown-ip", secret),
    ip,
    isNewSession: verified === null,
  };
}

/** Attach / refresh the signed cookie on an outgoing response. */
export function persistAnonIdentity(
  response: NextResponse,
  identity: AnonIdentity,
): void {
  const secret = getAnonSecret();
  if (!secret) return;

  response.cookies.set({
    name: ANON_COOKIE_NAME,
    value: signValue(identity.anonId, secret),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}
