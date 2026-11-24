"use client";

import { useEffect } from "react";
import { INQUIRY_LIST_KEY } from "./inquiry-form";

const SAFE_SLUG = /^[a-z0-9-]{1,100}$/;
const MAX_STORED = 50;

// A visitor who is not signed in came here from "Add to inquiry" on a product.
// The model is put on the list kept in this browser, so after registering and
// signing in it is already there. The form checks every stored line against
// the catalog again, so nothing stored here is trusted.
export function RememberProduct({ slug }: { slug: string }) {
  useEffect(() => {
    if (!SAFE_SLUG.test(slug)) return;
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(INQUIRY_LIST_KEY) ?? "[]");
      const list: unknown[] = Array.isArray(parsed) ? parsed : [];
      const has = list.some((x) => (x as { slug?: unknown } | null)?.slug === slug);
      if (has || list.length >= MAX_STORED) return;
      list.push({ slug, quantity: 1, polish: null, fibers: null });
      localStorage.setItem(INQUIRY_LIST_KEY, JSON.stringify(list));
    } catch {
      // Storage blocked or damaged: the model is simply not remembered.
    }
  }, [slug]);
  return null;
}
