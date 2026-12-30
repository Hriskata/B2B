"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Phone only: the main button stays within reach, but only while no other
// inquiry button is on screen (one filled red button at a time).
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
    document.querySelectorAll("[data-main-cta]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  if (hidden) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-section p-3 sm:hidden">
      <Link href={href} className="btn btn-primary w-full">
        {label}
      </Link>
    </div>
  );
}
