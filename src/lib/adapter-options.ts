// Adapter type, adapter color and pigtails, from the owner's brief (point 1).
// Pure, so the site, the admin form and the tests share it.

export const ADAPTER_TYPES = ["standard", "shuttered"] as const;
// "without" = the model is also sold without pigtails.
export const PIGTAILS = ["without", "standard", "ribbon"] as const;
// The colours the brief names: blue UPC, green APC, violet OM4 (beige is for
// OM1/OM2, which the catalog has no field for yet, so it is never derived).
export const ADAPTER_COLORS = ["blue", "green", "violet"] as const;

export type AdapterType = (typeof ADAPTER_TYPES)[number];
export type Pigtail = (typeof PIGTAILS)[number];
export type AdapterColor = (typeof ADAPTER_COLORS)[number];

// "Shuttered, standard" -> ["standard", "shuttered"] (in the order of `allowed`);
// null when something else is in the list.
function parseList<T extends string>(value: string, allowed: readonly T[]): T[] | null {
  const parts = value
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (!parts.every((p) => (allowed as readonly string[]).includes(p))) return null;
  return allowed.filter((a) => parts.includes(a));
}

export const parseAdapterTypes = (value: string) => parseList(value, ADAPTER_TYPES);
export const parsePigtails = (value: string) => parseList(value, PIGTAILS);

// The color follows the technical configuration (the brief): SM/UPC is blue,
// SM/APC is green, and a model with grade OM4 has violet adapters.
export function adapterColorsOf(variants: string[], grades: string[]): AdapterColor[] {
  const found = new Set<AdapterColor>();
  for (const variant of variants) {
    const tokens = new Set(variant.toUpperCase().split(/[\s/]+/).filter(Boolean));
    if (tokens.has("SM") && tokens.has("UPC")) found.add("blue");
    if (tokens.has("SM") && tokens.has("APC")) found.add("green");
    if (tokens.has("MM") && grades.includes("OM4")) found.add("violet");
  }
  return ADAPTER_COLORS.filter((c) => found.has(c));
}
