// lib/analytics.ts
// ----------------------------------------------------------------------------
// One tiny helper for product events. It sends nothing unless the visitor has
// accepted analytics (see components/ConsentBanner.tsx) and Google Analytics has
// loaded. Event names follow the funnel in the strategy blueprint.
//
// NEVER put image data, file names, e-mail addresses or user ids in params.
// ----------------------------------------------------------------------------

export type AnalyticsEvent =
  | "lab_opened"
  | "lab_photo_loaded"
  | "lab_adjusted"
  | "lab_downloaded"
  | "lab_signup_clicked"
  | "signup_started"
  | "ai_restore_started"
  | "ai_restore_succeeded"
  | "checkout_started"
  | "purchase_completed";

type Params = Record<string, string | number | boolean>;

export const CONSENT_KEY = "phixl:analytics-consent";

export function hasAnalyticsConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

export function track(event: AnalyticsEvent, params: Params = {}): void {
  if (typeof window === "undefined" || !hasAnalyticsConsent()) return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  w.gtag?.("event", event, params);
}
