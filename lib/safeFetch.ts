// lib/safeFetch.ts
// ----------------------------------------------------------------------------
// Download an AI result without trusting the URL. Model output is fetched
// server-side, so it must only ever come from the provider's CDN (otherwise a
// poisoned URL could make our server call internal addresses) and must be
// size-capped (otherwise a huge body could exhaust memory).
// ----------------------------------------------------------------------------

const ALLOWED_HOST_SUFFIXES = ["replicate.delivery", "replicate.com"];

export function isAllowedResultUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

export async function downloadResultImage(
  rawUrl: string,
  maxBytes = 40 * 1024 * 1024,
): Promise<Buffer> {
  if (!isAllowedResultUrl(rawUrl)) {
    throw new Error("Refusing to download from an untrusted host.");
  }

  // `redirect: "error"` stops an allowed host from bouncing us elsewhere.
  const res = await fetch(rawUrl, { redirect: "error" });
  if (!res.ok || !res.body) {
    throw new Error(`Result download failed (HTTP ${res.status}).`);
  }

  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new Error("Result image is too large.");

  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Result image is too large.");
    }
    chunks.push(value);
  }
  if (total === 0) throw new Error("Result image was empty.");
  return Buffer.concat(chunks);
}
