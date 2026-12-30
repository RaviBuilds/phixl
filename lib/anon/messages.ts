// lib/anon/messages.ts
// ----------------------------------------------------------------------------
// User-facing copy for every anonymous-flow failure code.
//
// Errors crossing the network are stable CODES plus one of these sentences.
// Nothing here mentions the model provider, the database, storage paths or any
// other internal detail — raw errors are logged server-side only.
// ----------------------------------------------------------------------------

export const ANON_MESSAGES: Record<string, string> = {
  ANONYMOUS_DISABLED:
    "Free restoration without an account is currently unavailable. Create an account to continue.",
  AI_UNAVAILABLE:
    "Restoration is temporarily paused. Please try again a little later.",
  NOT_CONFIGURED:
    "Restoration is temporarily unavailable. Please try again later.",
  SERVICE_UNAVAILABLE:
    "Restoration is temporarily unavailable. Please try again later.",
  RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
  AUTHENTICATED:
    "You're signed in — continue in your dashboard to use your credits.",
  TURNSTILE_REQUIRED: "Please complete the verification check and try again.",
  TURNSTILE_FAILED:
    "Verification failed. Please refresh the page and try again.",
  MISSING_FILE: "Please choose a photo to restore.",
  BAD_REQUEST: "That request could not be processed. Please try again.",
  FILE_TOO_LARGE: "That file is too large.",
  UNSUPPORTED_TYPE: "Please upload a JPG, PNG or WebP image.",
  INVALID_IMAGE: "That file could not be read as an image.",
  IMAGE_TOO_LARGE: "That image is too large to process.",
  FREE_LIMIT_REACHED:
    "You've used your free restoration. Get credits to restore more photos.",
  GLOBAL_LIMIT_REACHED:
    "Free restorations are at capacity right now. Please try again later, or get credits to restore now.",
  JOB_IN_PROGRESS: "A restoration is already running. Hang tight.",
  PROCESSING_FAILED:
    "The restoration could not be completed. Your free restoration was not used.",
  PROCESSING_TIMEOUT:
    "The restoration took too long and was stopped. Your free restoration was not used.",
  NOT_FOUND: "That restoration could not be found.",
};

export function messageFor(code: string | null | undefined): string {
  if (!code) return ANON_MESSAGES.BAD_REQUEST;
  return ANON_MESSAGES[code] ?? ANON_MESSAGES.BAD_REQUEST;
}
