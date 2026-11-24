"use client";

import { useEffect } from "react";
import { INQUIRY_LIST_KEY } from "./inquiry-form";
import { withProduct } from "./remembered-list";

// A visitor who is not signed in came here from "Add to inquiry" on a product.
// The model is put on the list kept in this browser, so after registering and
// signing in (in the same browser) it is already there. The rules are in
// withProduct; the form checks every stored line against the catalog again.
export function RememberProduct({ slug }: { slug: string }) {
  useEffect(() => {
    try {
      const next = withProduct(localStorage.getItem(INQUIRY_LIST_KEY), slug);
      if (next !== null) localStorage.setItem(INQUIRY_LIST_KEY, next);
    } catch {
      // Storage blocked: the model is simply not remembered.
    }
  }, [slug]);
  return null;
}
