// lib/safeRedirect.ts
// ----------------------------------------------------------------------------
// The OAuth / e-mail-link callback receives `?next=` from the URL, which an
// attacker controls. Only same-site absolute paths are allowed through.
//
// The old code did `${origin}${next}`, so next="@evil.example" produced
// https://www.phixl.online@evil.example, which browsers send to evil.example.
// ----------------------------------------------------------------------------

export function safeNextPath(
  next: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) return fallback;

  // Must be a rooted path, and not protocol-relative ("//host") or "/\host".
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;

  // No control characters or backslashes anywhere (browsers normalise "\" to "/").
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;

  // Decode once and re-check, to catch "/%2F%2Fevil.example".
  let decoded: string;
  try {
    decoded = decodeURIComponent(next);
  } catch {
    return fallback;
  }
  if (decoded.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(decoded)) return fallback;

  return next;
}
