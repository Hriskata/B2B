import { describe, expect, it, vi } from "vitest";
import type { PublicProduct } from "@/lib/catalog";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const base = {
  description: "", descriptionEn: null, series: "mpo", ports: 12, fibers: 24, maxFibersVariant: 288,
  rackUnits: 1, fibersPerRu: 24, polish: ["SM/UPC"], fiberGrades: [], adapterTypes: [], pigtails: [], layoutVariants: [], splice: true, frontDoor: null,
} satisfies Omit<PublicProduct, "slug" | "sku" | "name" | "connector" | "mpoPorts">;

vi.mock("@/lib/catalog", () => ({
  // Only published models ever come from listPublicProducts.
  listPublicProducts: vi.fn(async () => [
    { ...base, slug: "hd-odf-001-lc12-mpo", sku: "HD-ODF-001-LC12-MPO", name: "High-Density LC12 → MPO", connector: "LC/MPO", mpoPorts: 2 },
    { ...base, slug: "hd-odf-006-mpo12", sku: "HD-ODF-006-MPO12", name: "MPO [12] (test)\nbreak", connector: "MPO", mpoPorts: 12 },
  ]),
}));

const { GET } = await import("./route");

describe("/llms.txt", () => {
  it("is plain text with the series, the models and their numbers, and no price", async () => {
    const res = await GET();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const text = await res.text();
    expect(text).toMatch(/^# ODFFiber/);
    expect(text).toContain("- [MPO solutions](http://localhost:3200/en/series/mpo): 2 models");
    expect(text).toContain(
      "- [High-Density LC12 → MPO, HD-ODF-001-LC12-MPO](http://localhost:3200/en/products/hd-odf-001-lc12-mpo): 12 LC ports, 2 MPO ports, 24–288 fibers, 1RU",
    );
    expect(text).not.toContain("LC/MPO ports");
    // An MPO panel: one kind of port, said once.
    expect(text).toMatch(/hd-odf-006-mpo12\): 12 MPO ports, 24–288 fibers/);
    expect(text).toContain("Temperature: −20 °C to +60 °C");
    expect(text).not.toMatch(/€|EUR|\d+[.,]\d{2}\s*€|amount|cents/i);
  });

  it("keeps catalog text from breaking a Markdown link", async () => {
    const text = await (await GET()).text();
    expect(text).toContain("- [MPO 12 test break, HD-ODF-006-MPO12](");
  });
});
