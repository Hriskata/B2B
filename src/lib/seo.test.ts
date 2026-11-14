import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";
import {
  breadcrumbJsonLd,
  itemListJsonLd,
  organizationJsonLd,
  productJsonLd,
  productProperties,
  serializeJsonLd,
} from "./seo";

const product = { slug: "produkt-1", name: "Продукт 1", description: "Описание." };

describe("productJsonLd", () => {
  it("describes the product with an absolute URL and has no offer or price", () => {
    const data = productJsonLd(product, "https://shop.example.bg/");

    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Продукт 1",
      description: "Описание.",
      url: "https://shop.example.bg/products/produkt-1",
    });
    expect(JSON.stringify(data)).not.toMatch(/offers|price|EUR|Offer/i);
  });

  it("adds the code, an absolute picture address and the brand when known", () => {
    const data = productJsonLd(
      { ...product, sku: "HDS-ODF-002-SC24", image: "/images/products/hds-odf-002-sc24.webp", brand: "ODFFiber" },
      "https://shop.example.bg",
      "en",
    );
    expect(data).toMatchObject({
      url: "https://shop.example.bg/en/products/produkt-1",
      sku: "HDS-ODF-002-SC24",
      image: "https://shop.example.bg/images/products/hds-odf-002-sc24.webp",
      brand: { "@type": "Brand", name: "ODFFiber" },
    });
    expect(JSON.stringify(data)).not.toMatch(/offers|price|EUR|Offer/i);
    // A model without a picture has no image field (not an empty one).
    expect(productJsonLd({ ...product, image: null }, "https://shop.example.bg")).not.toHaveProperty("image");
  });
});

describe("serializeJsonLd", () => {
  it("round-trips ordinary data", () => {
    const data = { a: "б", n: 1, nested: { ok: true } };
    expect(JSON.parse(serializeJsonLd(data))).toEqual(data);
  });

  it("cannot close the script tag or inject markup", () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script><img src=x onerror="y">&' });

    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(out).not.toContain("&");
    // Still decodes to the original text.
    expect(JSON.parse(out).name).toContain("</script>");
  });

  it("escapes the JS line separators", () => {
    const text = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c`;
    const out = serializeJsonLd({ text });

    expect(out).not.toContain(String.fromCharCode(0x2028));
    expect(out).not.toContain(String.fromCharCode(0x2029));
    expect(JSON.parse(out).text).toBe(text);
  });
});

describe("formatMoney", () => {
  it("formats euro cents in Bulgarian style", () => {
    expect(formatMoney(1250, "EUR")).toMatch(/^12,50\s€$/);
    expect(formatMoney(5, "EUR")).toMatch(/^0,05\s€$/);
    expect(formatMoney(123456, "EUR")).toMatch(/1\s?234,56\s€/);
  });

  it("formats in English style on English pages", () => {
    expect(formatMoney(1250, "EUR", "en-GB")).toBe("€12.50");
  });
});

describe("organizationJsonLd", () => {
  it("has only a name and a URL without a trailing slash, and no price", () => {
    expect(organizationJsonLd("ODFFiber", "https://odffiber.example/")).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "ODFFiber",
      url: "https://odffiber.example",
    });
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers the items from 1 and has no price", () => {
    const data = breadcrumbJsonLd([
      { name: "Продукти", url: "https://x.bg/products" },
      { name: "Модел", url: "https://x.bg/products/m" },
    ]);

    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement.map((i) => [i.position, i.name, i.item])).toEqual([
      [1, "Продукти", "https://x.bg/products"],
      [2, "Модел", "https://x.bg/products/m"],
    ]);
    expect(JSON.stringify(data)).not.toMatch(/price|offers/i);
  });
});

describe("product facts for machines", () => {
  const labels = {
    connector: "Connector", ports: "Ports", mpoPorts: "MPO ports", fibers: "Fibers", height: "Height",
    polish: "Polish", temperature: "Temperature", coating: "Coating", compliance: "Compliance",
  };
  const common = { temperatureC: { min: -20, max: 60 }, coating: "Powder coating", compliance: ["RoHS", "REACH"] };
  const p = { connector: "SC", ports: 24, mpoPorts: null, fibers: 24, maxFibersVariant: 96, rackUnits: 1, polish: ["SM/UPC", "SM/APC"] };

  it("gives the spec numbers, a fiber range as min/max and the common facts", () => {
    const props = productProperties(p, labels, common);
    const by = Object.fromEntries(props.map((x) => [x.name, x]));
    expect(by.Ports).toMatchObject({ "@type": "PropertyValue", value: 24 });
    expect(by.Fibers).toMatchObject({ minValue: 24, maxValue: 96 });
    expect(by.Fibers).not.toHaveProperty("value");
    expect(by.Height).toMatchObject({ value: 1, unitText: "RU" });
    expect(by.Polish).toMatchObject({ value: "SM/UPC, SM/APC" });
    expect(by.Temperature).toMatchObject({ minValue: -20, maxValue: 60, unitCode: "CEL" });
    expect(by.Compliance).toMatchObject({ value: "RoHS, REACH" });
    expect(by).not.toHaveProperty("MPO ports");
    expect(JSON.stringify(props)).not.toMatch(/price|offers|EUR|€|material|alumin|steel/i);
  });

  it("leaves out what is not known and gives one number without a larger variant", () => {
    const props = productProperties({ ...p, connector: null, ports: null, maxFibersVariant: null, polish: [] }, labels, common);
    const names = props.map((x) => x.name);
    expect(names).not.toContain("Connector");
    expect(names).not.toContain("Ports");
    expect(names).not.toContain("Polish");
    expect(props.find((x) => x.name === "Fibers")).toMatchObject({ value: 24 });
  });

  it("puts colour and the facts on the product", () => {
    const data = productJsonLd({ ...product, color: "Black", properties: productProperties(p, labels, common) }, "https://shop.example.bg");
    expect(data).toMatchObject({ color: "Black" });
    expect(data.additionalProperty?.length).toBeGreaterThan(5);
    expect(JSON.stringify(data)).not.toMatch(/offers|price|EUR|Offer/i);
  });
});

describe("itemListJsonLd", () => {
  it("lists the models in order with absolute links", () => {
    const data = itemListJsonLd("Products", [
      { name: "A", url: "https://shop.example.bg/products/a" },
      { name: "B", url: "https://shop.example.bg/products/b" },
    ]);
    expect(data).toMatchObject({ "@type": "ItemList", name: "Products", numberOfItems: 2 });
    expect(data.itemListElement[1]).toEqual({ "@type": "ListItem", position: 2, name: "B", url: "https://shop.example.bg/products/b" });
  });
});
