import { describe, expect, it } from "vitest";
import { commonSpecRows } from "./catalog-facts";

describe("specifications common to every model (PDF catalog)", () => {
  it("lists coating, colour, temperature and compliance in each language", () => {
    expect(commonSpecRows("bg")).toEqual([
      ["Покритие", "Прахово боядисване"],
      ["Цвят", "Черен"],
      ["Температура", "от −20 °C до +60 °C"],
      ["Съответствие", "RoHS, REACH"],
    ]);
    expect(commonSpecRows("en")).toEqual([
      ["Coating", "Powder coating"],
      ["Color", "Black"],
      ["Temperature", "−20 °C to +60 °C"],
      ["Compliance", "RoHS, REACH"],
    ]);
  });

  it("does not state a material: steel or aluminium is still a question", () => {
    for (const lang of ["bg", "en"] as const) {
      expect(JSON.stringify(commonSpecRows(lang))).not.toMatch(/алумин|стомана|alumin|steel|материал|material/i);
    }
  });
});
