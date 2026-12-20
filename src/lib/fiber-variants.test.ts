import { describe, expect, it } from "vitest";
import { connectorsInUse, normalizeConnector } from "./connectors";
import { fiberTypesOf, parseFiberGrades, polishesOf } from "./fiber-variants";

describe("fiber type and polish from the variants", () => {
  it("reads both parts of SM/UPC style variants", () => {
    expect(fiberTypesOf(["SM/UPC", "SM/APC", "MM/UPC"])).toEqual(["SM", "MM"]);
    expect(polishesOf(["SM/UPC", "SM/APC", "MM/UPC"])).toEqual(["UPC", "APC"]);
  });

  it("reads the fiber of MPO variants and no polish", () => {
    expect(fiberTypesOf(["MPO/MTP SM", "MPO/MTP MM"])).toEqual(["SM", "MM"]);
    expect(polishesOf(["MPO/MTP SM", "MPO/MTP MM"])).toEqual([]);
  });

  it("says nothing when the variants say nothing", () => {
    expect(fiberTypesOf(["MPO/MTP"])).toEqual([]);
    expect(polishesOf([])).toEqual([]);
  });
});

describe("fiber grades", () => {
  it("accepts OS2 and OM4 only, in any case, without repeats", () => {
    expect(parseFiberGrades("")).toEqual([]);
    expect(parseFiberGrades("om4, os2")).toEqual(["OS2", "OM4"]);
    expect(parseFiberGrades("OS2,OS2")).toEqual(["OS2"]);
    expect(parseFiberGrades("OM3")).toBeNull();
    expect(parseFiberGrades("OS2, evil")).toBeNull();
  });
});

describe("connectors", () => {
  it("accepts the connectors of the brief, alone or joined with a slash", () => {
    for (const ok of ["LC", "sc", "MPO", "E2000", "mdc", "LC/MPO", " lc / mpo "]) expect(normalizeConnector(ok)).not.toBeNull();
    expect(normalizeConnector("lc/mpo")).toBe("LC/MPO");
  });

  it("refuses anything else", () => {
    for (const bad of ["FC", "LC/", "/LC", "LC/LC", "LC MPO", "<b>LC</b>", "LC/MPO/XX"]) expect(normalizeConnector(bad)).toBeNull();
  });

  it("lists only the connectors some product has, in the order of the brief", () => {
    expect(connectorsInUse([{ connector: "SC" }, { connector: "LC/MPO" }, { connector: null }])).toEqual(["LC", "SC", "MPO"]);
    expect(connectorsInUse([])).toEqual([]);
  });
});
