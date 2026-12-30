import { describe, expect, it } from "vitest";
import { similarProducts } from "./similar-products";

const p = (slug: string, series: string | null, connector: string | null, fibers: number | null) => ({
  slug,
  series,
  connector,
  fibers,
});

describe("similar products", () => {
  const current = p("a", "hds", "LC", 48);
  const all = [
    current,
    p("other-series", "uds", "LC", 48),
    p("far", "hds", "LC", 144),
    p("other-connector", "hds", "SC", 48),
    p("near", "hds", "LC", 72),
  ];

  it("orders by series, then connector, then fibers, without the product itself", () => {
    expect(similarProducts(all, current, 10).map((x) => x.slug)).toEqual([
      "near",
      "far",
      "other-connector",
      "other-series",
    ]);
  });

  it("returns at most three", () => {
    expect(similarProducts(all, current)).toHaveLength(3);
  });

  it("does not treat two unknown series as the same one", () => {
    const unknown = p("u", null, "LC", 48);
    const list = [p("v", null, "SC", 48), p("w", "hds", "LC", 48)];
    expect(similarProducts(list, unknown).map((x) => x.slug)).toEqual(["w", "v"]);
  });
});
