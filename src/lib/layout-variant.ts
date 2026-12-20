// The two variants shown in the owner's pictures (duplex assignment and fiber
// color code): "standard" (IEC 60304) and "crossed" (FOTAG). The admin sets
// which of them a model is offered in; the customer chooses one in the
// inquiry. A model with one variant gets it without asking; with none, there
// is no choice and no picture.
export const LAYOUT_VARIANTS = ["standard", "crossed"] as const;
export type LayoutVariant = (typeof LAYOUT_VARIANTS)[number];

export const LAYOUT_VARIANT_IMAGES: Record<LayoutVariant, { src: string; width: number; height: number }> = {
  standard: { src: "/images/variants/connector-standard.png", width: 443, height: 214 },
  crossed: { src: "/images/variants/connector-crossed.png", width: 431, height: 217 },
};

export const LAYOUT_VARIANT_NAMES: Record<"bg" | "en", Record<LayoutVariant, string>> = {
  bg: { standard: "Standard (IEC 60304)", crossed: "Crossed (FOTAG)" },
  en: { standard: "Standard (IEC 60304)", crossed: "Crossed (FOTAG)" },
};

// "Crossed, standard" -> ["standard", "crossed"] (in the order of the brief);
// null when something else is in the list.
export function parseLayoutVariants(value: string): LayoutVariant[] | null {
  const parts = value.split(",").map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (!parts.every((p) => (LAYOUT_VARIANTS as readonly string[]).includes(p))) return null;
  return LAYOUT_VARIANTS.filter((v) => parts.includes(v));
}

export function isLayoutVariant(value: unknown): value is LayoutVariant {
  return (LAYOUT_VARIANTS as readonly unknown[]).includes(value);
}
