// lib/anon/turnstile.ts
// ----------------------------------------------------------------------------
// Cloudflare Turnstile verification (no SDK — one documented HTTPS call).
//
// Behaviour is explicit and fail-closed:
//   * secret set               -> a missing, malformed, expired, reused or
//                                 otherwise invalid token rejects the request.
//                                 (Cloudflare reports expired/replayed tokens as
//                                 the `timeout-or-duplicate` error code, so they
//                                 land in the same "failed" bucket.)
//   * secret unset, production -> "misconfigured": anonymous restoration is
//                                 refused rather than run without a human check.
//   * secret unset, non-prod   -> "skipped": practical for local development and
//                                 automated tests (use Cloudflare's always-pass
//                                 test keys for an end-to-end check).
// The verification response is never forwarded to the browser.
// ----------------------------------------------------------------------------

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileOutcome =
  | "skipped"
  | "passed"
  | "missing"
  | "failed"
  | "misconfigured";

export function isTurnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstile(
  token: string | null | undefined,
  remoteIp: string | null,
): Promise<TurnstileOutcome> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[turnstile] TURNSTILE_SECRET_KEY is not set in production; " +
          "anonymous restoration refused (fail-closed).",
      );
      return "misconfigured";
    }
    return "skipped";
  }
  if (!token) return "missing";

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (!res.ok) {
      console.error(`[turnstile] verify endpoint returned HTTP ${res.status}`);
      return "failed";
    }

    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (data.success) return "passed";

    console.warn(
      `[turnstile] rejected: ${(data["error-codes"] ?? []).join(",") || "unknown"}`,
    );
    return "failed";
  } catch (error) {
    console.error(
      "[turnstile] verification error:",
      error instanceof Error ? error.message : error,
    );
    return "failed";
  }
}
