import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { localePath, LANGS } from "@/i18n";
import { listProductDates, listPublicProducts } from "@/lib/catalog";
import { productImageSrc } from "@/lib/product-image-file";
import { getEnv } from "@/lib/env";
import { listGroups } from "@/lib/groups";

// Public pages only, and no prices: it is built from PublicProduct. The legal
// pages are left out until their real text exists. Every page is listed in
// both languages, each entry pointing at the other one (hreflang).
const STATIC_PATHS = ["/", "/products", "/about", "/contacts", "/faq"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const root = getEnv().APP_URL.replace(/\/$/, "");
  const [products, dates, groups] = await Promise.all([listPublicProducts(), listProductDates(), listGroups("bg")]);
  // When a page last changed: a product page by its own row, the catalog and
  // a series page by their newest model (search engines, AI ones included,
  // prefer fresh pages). Pages with fixed text have no date.
  const changed = new Map(dates.map((d) => [d.slug, d.updatedAt]));
  const newest = (slugs: string[]) =>
    slugs.reduce<Date | undefined>((acc, slug) => {
      const at = changed.get(slug);
      return at && (!acc || at > acc) ? at : acc;
    }, undefined);
  // Each product page lists its render (image sitemap), so search engines
  // find the pictures and know which page they belong to.
  const pages: { path: string; image?: string | null; lastModified?: Date }[] = [
    ...STATIC_PATHS.map((path) => ({
      path,
      lastModified: path === "/products" ? newest(products.map((p) => p.slug)) : undefined,
    })),
    ...groups.map(({ key }) => ({
      path: `/series/${key}`,
      lastModified: newest(products.filter((p) => p.series === key).map((p) => p.slug)),
    })),
    ...products.map((p) => ({
      path: `/products/${p.slug}`,
      image: productImageSrc(p.sku, p.imageHash),
      lastModified: changed.get(p.slug),
    })),
  ];
  return pages.flatMap(({ path, image, lastModified }) =>
    LANGS.map((lang) => ({
      url: `${root}${localePath(lang, path)}`,
      alternates: {
        languages: { bg: `${root}${localePath("bg", path)}`, en: `${root}${localePath("en", path)}` },
      },
      ...(image ? { images: [`${root}${image}`] } : {}),
      ...(lastModified ? { lastModified } : {}),
    })),
  );
}
