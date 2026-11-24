"use client";

import Link from "next/link";
import { useEffect } from "react";
import { trackEvent, type AnalyticsEvent, type EventParams } from "@/lib/analytics-events";

// A link that reports a click as an analytics event (only with consent, see
// trackEvent). `place` says where on the page it is; `cta` which action it is.
export function TrackLink({
  href,
  className,
  place,
  cta,
  children,
}: {
  href: string;
  className?: string;
  place: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={className} onClick={() => trackEvent("cta_click", { place, cta })}>
      {children}
    </Link>
  );
}

// Reports an event once when it is shown (for a confirmation that appears
// after the visitor did something).
export function TrackOnMount({ event, params }: { event: AnalyticsEvent; params?: EventParams }) {
  useEffect(() => {
    trackEvent(event, params);
    // The event and its parameters are fixed for the life of the element.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
