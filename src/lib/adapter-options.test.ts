import { describe, expect, it } from "vitest";
import { adapterColorsOf, parseAdapterTypes, parsePigtails } from "./adapter-options";

describe("adapter options", () => {
  it("reads adapter types and pigtails in the order of the brief, null for anything else", () => {
    expect(parseAdapterTypes("Shuttered, standard")).toEqual(["standard", "shuttered"]);
    expect(parseAdapterTypes("")).toEqual([]);
    expect(parseAdapterTypes("closed")).toBeNull();
    expect(parsePigtails("ribbon,without")).toEqual(["without", "ribbon"]);
    expect(parsePigtails("mpo")).toBeNull();
  });

  it("derives the adapter color from the configuration", () => {
    expect(adapterColorsOf(["SM/UPC", "MM/UPC"], [])).toEqual(["blue"]);
    expect(adapterColorsOf(["SM/UPC", "SM/APC"], [])).toEqual(["blue", "green"]);
    expect(adapterColorsOf(["MM/UPC"], ["OM4"])).toEqual(["violet"]);
    // No data, no color: MPO variants have no polish, OM1/OM2 (beige) is not in the catalog.
    expect(adapterColorsOf(["MPO/MTP SM"], [])).toEqual([]);
    expect(adapterColorsOf(["MM/UPC"], [])).toEqual([]);
  });
});
