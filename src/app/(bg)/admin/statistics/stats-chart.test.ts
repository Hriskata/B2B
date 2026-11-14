import { describe, expect, it } from "vitest";
import { barPercent, sortForMetric } from "./stats-chart";

const row = (productId: string, inquiries: number, units: number) => ({
  productId,
  name: productId,
  published: true,
  inquiries,
  units,
});

describe("sortForMetric", () => {
  const rows = [row("a", 3, 10), row("b", 5, 2), row("c", 3, 40), row("d", 0, 0), row("e", 0, 0)];

  it("sorts by inquiries, ties by units, then keeps the given order", () => {
    expect(sortForMetric(rows, "inquiries").map((r) => r.productId)).toEqual(["b", "c", "a", "d", "e"]);
  });

  it("sorts by units, ties by inquiries", () => {
    expect(sortForMetric(rows, "units").map((r) => r.productId)).toEqual(["c", "a", "b", "d", "e"]);
  });

  it("does not change the input", () => {
    sortForMetric(rows, "units");
    expect(rows.map((r) => r.productId)).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("barPercent", () => {
  it("scales to the largest value", () => {
    expect(barPercent(50, 200)).toBe(25);
    expect(barPercent(200, 200)).toBe(100);
  });

  it("draws nothing for zero and when there is no data", () => {
    expect(barPercent(0, 10)).toBe(0);
    expect(barPercent(0, 0)).toBe(0);
  });

  it("gives a small value a visible sliver", () => {
    expect(barPercent(1, 100000)).toBe(1);
  });
});
