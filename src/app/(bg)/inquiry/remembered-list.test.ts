import { describe, expect, it } from "vitest";
import { MAX_STORED, withProduct } from "./remembered-list";

describe("withProduct", () => {
  it("adds a model once, with one unit and no settings", () => {
    const next = withProduct(null, "hds-odf-001-sc12");
    expect(JSON.parse(next!)).toEqual([{ slug: "hds-odf-001-sc12", quantity: 1, polish: null, fibers: null, layout: null }]);
    expect(withProduct(next, "hds-odf-001-sc12")).toBeNull();
  });

  it("keeps what was already there", () => {
    const first = withProduct(null, "a-1")!;
    const both = JSON.parse(withProduct(first, "b-2")!);
    expect(both.map((x: { slug: string }) => x.slug)).toEqual(["a-1", "b-2"]);
  });

  it("refuses anything that is not a plain catalog address", () => {
    for (const bad of ["", "A-B", "a b", "../x", "<script>", "a".repeat(101), "a;b", "a/b"]) {
      expect(withProduct(null, bad)).toBeNull();
    }
  });

  it("treats damaged storage as an empty list", () => {
    expect(JSON.parse(withProduct("{not json", "a-1")!)).toHaveLength(1);
    expect(JSON.parse(withProduct('{"slug":"x"}', "a-1")!)).toHaveLength(1);
  });

  it("does not grow past the limit", () => {
    const full = JSON.stringify(Array.from({ length: MAX_STORED }, (_, i) => ({ slug: `m-${i}`, quantity: 1 })));
    expect(withProduct(full, "new-one")).toBeNull();
  });

  it("keeps the variant chosen on the product page, but only a known one", () => {
    expect(JSON.parse(withProduct(null, "hds-odf-001-sc12", "crossed")!)[0].layout).toBe("crossed");
    expect(JSON.parse(withProduct(null, "hds-odf-001-sc12", "<b>")!)[0].layout).toBeNull();
  });
});
