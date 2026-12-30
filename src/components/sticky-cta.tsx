"use client";

import { useEffect, useState } from "react";
import { TrackLink } from "@/components/track-link";

// Phone only: the main button stays within reach, but only while no other
// inquiry button or the footer (which has its own) is on screen.
export function StickyCta({ href, label }: { href: string; label: string }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setHidden(visible.size > 0);
    });
    document.querySelectorAll("[data-main-cta], footer").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  if (hidden) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-section p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
      <TrackLink href={href} place="sticky" cta="inquiry" className="btn btn-primary w-full">
        {label}
      </TrackLink>
    </div>
  );
}
