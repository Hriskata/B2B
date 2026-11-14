import { localePath, type Lang } from "@/i18n";
import type { PublicProduct } from "./catalog";

// Structured data for search engines. It is built from PublicProduct, which
// has no price field, and it deliberately has no `offers` (checklist A: a
// guest must not get a price in JSON-LD).
// `image` is the site path of the render ("/images/products/..."), made
// absolute here; Google shows products with a picture in its results.
export function productJsonLd(
  product: Pick<PublicProduct, "slug" | "name" | "description"> & {
    sku?: string | null;
    image?: string | null;
    brand?: string;
    color?: string;
    // Technical facts as schema.org PropertyValue (see productProperties).
    properties?: PropertyValue[];
  },
  baseUrl: string,
  lang: Lang = "bg",
) {
  const root = baseUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    url: `${root}${localePath(lang, `/products/${product.slug}`)}`,
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.image ? { image: `${root}${product.image}` } : {}),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(product.color ? { color: product.color } : {}),
    ...(product.properties?.length ? { additionalProperty: product.properties } : {}),
  };
}

export type PropertyValue = {
  "@type": "PropertyValue";
  name: string;
  value?: string | number;
  minValue?: number;
  maxValue?: number;
  unitText?: string;
  unitCode?: string;
};

const prop = (name: string, rest: Omit<PropertyValue, "@type" | "name">): PropertyValue => ({
  "@type": "PropertyValue",
  name,
  ...rest,
});

// The technical facts of a model for machines (search engines, AI answers):
// the same numbers as the spec table, nothing else. A range is given as
// minValue/maxValue. `common` are the catalog-wide facts (catalog-facts.ts).
export function productProperties(
  p: Pick<PublicProduct, "connector" | "ports" | "mpoPorts" | "fibers" | "maxFibersVariant" | "rackUnits" | "polish">,
  labels: {
    connector: string;
    ports: string;
    mpoPorts: string;
    fibers: string;
    height: string;
    polish: string;
    temperature: string;
    coating: string;
    compliance: string;
  },
  common: { temperatureC: { min: number; max: number }; coating: string; compliance: readonly string[] },
): PropertyValue[] {
  const out: PropertyValue[] = [];
  if (p.connector) out.push(prop(labels.connector, { value: p.connector }));
  if (p.ports !== null) out.push(prop(labels.ports, { value: p.ports }));
  if (p.mpoPorts !== null) out.push(prop(labels.mpoPorts, { value: p.mpoPorts }));
  if (p.fibers !== null) {
    const max = p.maxFibersVariant;
    out.push(
      max !== null && max > p.fibers
        ? prop(labels.fibers, { minValue: p.fibers, maxValue: max })
        : prop(labels.fibers, { value: p.fibers }),
    );
  }
  if (p.rackUnits !== null) out.push(prop(labels.height, { value: p.rackUnits, unitText: "RU" }));
  if (p.polish.length) out.push(prop(labels.polish, { value: p.polish.join(", ") }));
  out.push(
    prop(labels.temperature, {
      minValue: common.temperatureC.min,
      maxValue: common.temperatureC.max,
      unitCode: "CEL",
      unitText: "°C",
    }),
    prop(labels.coating, { value: common.coating }),
    prop(labels.compliance, { value: common.compliance.join(", ") }),
  );
  return out;
}

// ItemList of models (catalog and series pages): position, name and the
// absolute address of each product page. No price.
export function itemListJsonLd(name: string, items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

// BreadcrumbList for search engines: items in order, each with an absolute URL.
export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function organizationJsonLd(name: string, baseUrl: string) {
  return { "@context": "https://schema.org", "@type": "Organization", name, url: baseUrl.replace(/\/$/, "") };
}

// Serialises JSON-LD for a <script type="application/ld+json"> tag. Characters
// that could close the tag or break out of the script are escaped, so catalog
// text can never inject markup.
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}
