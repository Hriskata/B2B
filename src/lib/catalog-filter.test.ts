import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PublicProduct } from "./catalog";
import { applyFilters, hasActiveFilters, parseFilters } from "./catalog-filter";
import { parseProductsFile } from "./product-import";

// The real 25 models, shaped like the public catalog rows.
const all: PublicProduct[] = parseProductsFile(JSON.parse(readFileSync("docs/products.json", "utf8"))).products.map(
  (p) => ({
    slug: p.slug,
    name: p.name,
    description: p.description,
    descriptionEn: null,
    sku: p.sku,
    series: p.series,
    connector: p.connector,
    ports: p.ports,
    mpoPorts: p.mpoPorts,
    fibers: p.fibers,
    maxFibersVariant: p.maxFibersVariant,
    rackUnits: p.rackUnits,
    fibersPerRu: p.fibers / p.rackUnits,
    polish: p.polish,
    fiberGrades: [], adapterTypes: [], pigtails: [], layoutVariants: [],
    splice: p.splice,
    frontDoor: p.frontDoor,
  }),
);

const run = (query: Record<string, string | string[] | undefined>) => applyFilters(all, parseFilters(query));

describe("parseFilters", () => {
  it("ignores unknown and malformed values", () => {
    const f = parseFilters({ series: "<script>", connector: "XX", fiber: "OM9", polish: "PC", ru: "5", fmin: "-1", fmax: "abc", splice: "x", sort: "evil" });
    expect(f).toEqual({
      series: null, connector: null, fiberType: null, polish: null, rackUnits: null, fibersMin: null, fibersMax: null, splice: null, sort: "default",
    });
    expect(hasActiveFilters(f)).toBe(false);
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseFilters({ series: ["hds", "uds"] }).series).toBe("hds");
  });
});

describe("applyFilters", () => {
  it("returns all 25 without filters", () => {
    expect(run({})).toHaveLength(25);
  });

  it("filters by series", () => {
    const r = run({ series: "hds" });
    expect(r).toHaveLength(7);
    expect(r.every((p) => p.series === "hds")).toBe(true);
  });

  it("has the six series of the brief: HD and UHD LC-to-MPO panels are not in MPO panels", () => {
    expect(run({ series: "hd" }).map((p) => p.sku)).toEqual([
      "HD-ODF-001-LC12-MPO", "HD-ODF-002-LC24-MPO", "HD-ODF-003-LC48-MPO", "HD-ODF-004-LC72-MPO", "HD-ODF-005-LC144-MPO",
    ]);
    expect(run({ series: "uhd" }).map((p) => p.sku)).toEqual([
      "UDS-ODF-002-LC288-MPO", "UDS-ODF-003-LC432-MPO", "UDS-ODF-004-LC576-MPO",
    ]);
    expect(run({ series: "mpo" }).map((p) => p.sku)).toEqual(["HD-ODF-006-MPO12", "HD-ODF-007-MPO24", "HD-ODF-008-MPO48"]);
    expect(run({ series: "quick-fit" })).toHaveLength(3);
    expect(run({ series: "uds" })).toHaveLength(4);
  });

  it("filters by fiber type and by polish, read from the variants", () => {
    // Every model lists a single-mode variant; the three MPO panels list only MPO/MTP ones.
    expect(run({ fiber: "SM" })).toHaveLength(25);
    expect(run({ fiber: "MM" })).toHaveLength(25);
    // MPO panels have no UPC or APC variant.
    const upc = run({ polish: "UPC" });
    expect(upc).toHaveLength(22);
    expect(upc.some((p) => p.series === "mpo")).toBe(false);
    expect(run({ polish: "APC" })).toHaveLength(22);
    expect(run({ fiber: "SM", polish: "APC", series: "hd" })).toHaveLength(5);
  });

  it("knows E2000 and MDC, but the catalog has no such model yet", () => {
    expect(parseFilters({ connector: "E2000" }).connector).toBe("E2000");
    expect(parseFilters({ connector: "MDC" }).connector).toBe("MDC");
    expect(run({ connector: "E2000" })).toHaveLength(0);
    expect(run({ connector: "MDC" })).toHaveLength(0);
  });

  it("matches LC/MPO panels for both LC and MPO", () => {
    expect(run({ connector: "MPO" }).some((p) => p.connector === "LC/MPO")).toBe(true);
    expect(run({ connector: "LC" }).some((p) => p.connector === "LC/MPO")).toBe(true);
    expect(run({ connector: "SC" }).every((p) => p.connector === "SC")).toBe(true);
  });

  it("filters by rack units, fiber range and splice, combined", () => {
    expect(run({ ru: "6" }).map((p) => p.sku).sort()).toEqual(["UDS-ODF-004-LC576", "UDS-ODF-004-LC576-MPO"]);
    const r = run({ fmin: "100", fmax: "300", splice: "0", ru: "1" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => p.fibers! >= 100 && p.fibers! <= 300 && p.splice === false && p.rackUnits === 1)).toBe(true);
  });

  it("sorts by fibers and by fibers per RU in both directions", () => {
    const asc = run({ sort: "fibers-asc" }).map((p) => p.fibers!);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = run({ sort: "density-desc" }).map((p) => p.fibersPerRu!);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    expect(desc[0]).toBe(576);
  });

  it("puts products without a value last", () => {
    const withGap = [{ ...all[0], fibers: null }, all[1]];
    const r = applyFilters(withGap, parseFilters({ sort: "fibers-desc" }));
    expect(r[1].fibers).toBeNull();
  });
});
