"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { INQUIRY_LIST_KEY } from "./inquiry-form";
import { withProduct } from "./remembered-list";

// A visitor who is not signed in came here from "Add to inquiry" on a product.
// The model is put on the list kept in this browser, so after registering and
// signing in (in the same browser) it is already there. The rules are in
// withProduct; the form checks every stored line against the catalog again.
function remember(slug: string | null, layout: string | null) {
  if (slug === null) return;
  try {
    const next = withProduct(localStorage.getItem(INQUIRY_LIST_KEY), slug, layout);
    if (next !== null) localStorage.setItem(INQUIRY_LIST_KEY, next);
  } catch {
    // Storage blocked: the model is simply not remembered.
  }
}

// A visitor who is not signed in and presses "Inquiry" goes straight to the
// registration page (decided 25.11.2026). The model they came with is kept
// first. The page around it stays as the fallback without JavaScript.
export function GuestToRegister({ slug, layout = null, href }: { slug: string | null; layout?: string | null; href: string }) {
  const router = useRouter();
  useEffect(() => {
    remember(slug, layout);
    router.replace(href);
  }, [slug, layout, href, router]);
  return null;
}
