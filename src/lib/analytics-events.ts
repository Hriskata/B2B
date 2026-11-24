import { GA_SCRIPT_ID } from "./consent";

// Events sent to Google Analytics (decided goal 24.11.2026: an inquiry; a
// visitor registers first). They are sent ONLY while the analytics script is on the page,
// which happens only after the visitor accepted cookies: without consent
// (or without a measurement id) nothing is pushed and nothing is stored.
export type AnalyticsEvent =
  | "cta_click" // a call to action was clicked; params: place, cta
  | "registration_started" // step 1 of the registration was accepted
  | "registration_completed" // the registration form was sent (the email is still to be confirmed)
  | "inquiry_submitted"; // the inquiry confirmation page was shown

export type EventParams = Record<string, string | number>;

export function trackEvent(name: AnalyticsEvent, params: EventParams = {}): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!document.getElementById(GA_SCRIPT_ID)) return;
  window.dataLayer = window.dataLayer ?? [];
  // gtag() pushes the `arguments` object itself, as Google's snippet does.
  function pushArguments() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  }
  (pushArguments as (...args: unknown[]) => void)("event", name, params);
}
