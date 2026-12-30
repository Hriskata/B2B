// The models offered under a product page (D-44). Pure: works on the public
// catalog rows, which carry no prices.

type Comparable = {
  slug: string;
  series: string | null;
  connector: string | null;
  fibers: number | null;
};

// Same series first, then the same connector, then the closest fiber count;
// ties keep the catalog order (A-46).
export function similarProducts<T extends Comparable>(all: T[], product: Comparable, limit = 3): T[] {
  const differs = (a: string | null, b: string | null) => (a !== null && a === b ? 0 : 1);
  const distance = (fibers: number | null) =>
    fibers === null || product.fibers === null ? Number.MAX_SAFE_INTEGER : Math.abs(fibers - product.fibers);
  return all
    .filter((p) => p.slug !== product.slug)
    .sort(
      (a, b) =>
        differs(a.series, product.series) - differs(b.series, product.series) ||
        differs(a.connector, product.connector) - differs(b.connector, product.connector) ||
        distance(a.fibers) - distance(b.fibers),
    )
    .slice(0, limit);
}
