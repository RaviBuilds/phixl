// lib/anon/crypto.ts
// ----------------------------------------------------------------------------
// Keyed hashing primitives for the anonymous flow.
//
//  * signValue/verifySignedValue — tamper-proof anonymous session cookie. The
//    browser can DELETE the cookie (and lose nothing but its own quota state)
//    but it cannot forge a different identity, so the cookie can be trusted as
//    ONE of several server-side quota keys.
//  * hashIdentifier — one-way keyed hash used for IP addresses so we never
//    persist a raw IP (data-minimisation) while still being able to count.
//
// Server-only module.
// ----------------------------------------------------------------------------
import crypto from "crypto";

/**
 * Resolve the signing secret. A dedicated secret is strongly preferred; we
 * fall back to the service-role key (server-only, never shipped to the client)
 * so that a deployment that forgot ANON_SESSION_SECRET still gets signed
 * cookies rather than silently unsigned ones.
 */
export function getAnonSecret(): string | null {
  const explicit = process.env.ANON_SESSION_SECRET;
  if (explicit && explicit.length >= 16) return explicit;

  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (fallback && fallback.length >= 16) return `derived:${fallback}`;

  return null;
}

function hmac(secret: string, value: string): string {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

/** `value.signature` — signature is a base64url HMAC-SHA256 of the value. */
export function signValue(value: string, secret: string): string {
  return `${value}.${hmac(secret, value)}`;
}

/** Returns the payload when the signature is valid, otherwise null. */
export function verifySignedValue(
  signed: string | undefined,
  secret: string,
): string | null {
  if (!signed) return null;
  const separator = signed.lastIndexOf(".");
  if (separator <= 0) return null;

  const value = signed.slice(0, separator);
  const signature = signed.slice(separator + 1);
  const expected = hmac(secret, value);

  // Constant-time comparison; length mismatch alone is not a timing leak here.
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;

  return value;
}

/** One-way keyed hash, truncated — enough to count, useless as an identifier. */
export function hashIdentifier(value: string, secret: string): string {
  return hmac(secret, `id:${value}`).slice(0, 32);
}

export function newAnonId(): string {
  return crypto.randomUUID();
}

/** Deterministic job id derived from the caller identity + their request id. */
export function deriveJobId(anonId: string, requestId: string): string {
  return crypto
    .createHash("sha256")
    .update(`${anonId}:${requestId}`)
    .digest("hex")
    .slice(0, 40);
}
