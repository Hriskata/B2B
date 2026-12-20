import { isLayoutVariant } from "@/lib/layout-variant";
const SAFE_SLUG = /^[a-z0-9-]{1,100}$/;
export const MAX_STORED = 50;

// The list kept in the browser, as stored text, with `slug` added once (one
// unit, no settings chosen yet). Returns null when nothing should change:
// a slug that is not a plain catalog address, a model already on the list or
// a full list. A damaged stored value is treated as an empty list. The form
// checks every stored line against the catalog again, so nothing here is
// trusted.
export function withProduct(stored: string | null, slug: string, layout: string | null = null): string | null {
  if (!SAFE_SLUG.test(slug)) return null;
  let list: unknown[] = [];
  try {
    const parsed: unknown = JSON.parse(stored ?? "[]");
    if (Array.isArray(parsed)) list = parsed;
  } catch {
    list = [];
  }
  if (list.some((x) => (x as { slug?: unknown } | null)?.slug === slug)) return null;
  if (list.length >= MAX_STORED) return null;
  return JSON.stringify([...list, { slug, quantity: 1, polish: null, fibers: null, layout: isLayoutVariant(layout) ? layout : null }]);
}
