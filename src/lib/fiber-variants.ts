// Fiber type and polish, from the owner's brief ("Fiber Type / Polish: OS2,
// OM4; UPC / APC"). The catalog keeps them together as variants such as
// "SM/UPC", "MM/UPC" or "MPO/MTP SM"; this reads the two parts back out.
// Pure, so the site, the filters and the tests share it.

export const FIBER_TYPES = ["SM", "MM"] as const;
export const POLISHES = ["UPC", "APC"] as const;
// The fiber grades the brief lists. Which model has which is data from the
// owner (docs/TODO-DATA.md): a product carries none until an admin sets it.
export const FIBER_GRADES = ["OS2", "OM4"] as const;

export type FiberType = (typeof FIBER_TYPES)[number];
export type Polish = (typeof POLISHES)[number];
export type FiberGrade = (typeof FIBER_GRADES)[number];

function tokens(variant: string): string[] {
  return variant.toUpperCase().split(/[\s/]+/).filter(Boolean);
}

export function fiberTypesOf(variants: string[]): FiberType[] {
  const found = new Set(variants.flatMap(tokens));
  return FIBER_TYPES.filter((t) => found.has(t));
}

export function polishesOf(variants: string[]): Polish[] {
  const found = new Set(variants.flatMap(tokens));
  return POLISHES.filter((p) => found.has(p));
}

// "os2, OM4" -> ["OS2", "OM4"] (in the order of FIBER_GRADES); null when
// something else is in the list.
export function parseFiberGrades(value: string): FiberGrade[] | null {
  const parts = value
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
  if (!parts.every((p) => (FIBER_GRADES as readonly string[]).includes(p))) return null;
  return FIBER_GRADES.filter((g) => parts.includes(g));
}
