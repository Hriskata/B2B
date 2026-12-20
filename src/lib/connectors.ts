// Connector types of the owner's brief (docs/Odffiber Website.pdf, section 1):
// "LC, SC, MPO, E2000, MDC according to the series". A panel with two kinds is
// written with a slash ("LC/MPO"). The catalog has no E2000 or MDC model yet.
export const CONNECTORS = ["LC", "SC", "MPO", "E2000", "MDC"] as const;

// "lc/mpo" -> "LC/MPO"; null when any part is not a known connector, or when
// the same one is repeated.
export function normalizeConnector(value: string): string | null {
  const parts = value
    .trim()
    .toUpperCase()
    .split("/")
    .map((p) => p.trim());
  const known = parts.every((p) => (CONNECTORS as readonly string[]).includes(p));
  return known && new Set(parts).size === parts.length ? parts.join("/") : null;
}

// The connectors that at least one product has, in the order of CONNECTORS.
export function connectorsInUse(products: { connector: string | null }[]): string[] {
  const used = new Set(products.flatMap((p) => (p.connector ? p.connector.split("/") : [])));
  return CONNECTORS.filter((c) => used.has(c));
}
