import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, tables } from "@/db";
import { LAYOUT_VARIANTS, type LayoutVariant } from "./layout-variant";

// PUBLIC catalog data. These functions are cached and shared by every visitor,
// so they must never read prices: they select explicit columns of `products`
// only (prices are a separate table, used only by the admin portal).

export type ProductSpecs = {
  sku: string | null;
  // A built-in series or an added group (groups.ts).
  series: string | null;
  connector: string | null;
  ports: number | null;
  mpoPorts: number | null;
  fibers: number | null;
  maxFibersVariant: number | null;
  rackUnits: number | null;
  // Computed from fibers and rackUnits, never stored.
  fibersPerRu: number | null;
  polish: string[];
  fiberGrades: string[];
  adapterTypes: string[];
  pigtails: string[];
  layoutVariants: LayoutVariant[];
  splice: boolean | null;
  // null = not known yet.
  frontDoor: boolean | null;
};

export type PublicProduct = {
  slug: string;
  name: string;
  description: string;
  descriptionEn: string | null;
  // Set when a photo was uploaded from the admin portal (D-46).
  imageHash?: string | null;
} & ProductSpecs;

// Explicit columns only: never `select()` of the whole table, and never prices.
const publicColumns = {
  slug: tables.products.slug,
  name: tables.products.name,
  description: tables.products.description,
  descriptionEn: tables.products.descriptionEn,
  sku: tables.products.sku,
  imageHash: tables.productImages.hash,
  series: sql<string | null>`coalesce(${tables.products.series}::text, ${tables.products.groupKey})`,
  connector: tables.products.connector,
  ports: tables.products.ports,
  mpoPorts: tables.products.mpoPorts,
  fibers: tables.products.fibers,
  maxFibersVariant: tables.products.maxFibersVariant,
  rackUnits: tables.products.rackUnits,
  polish: tables.products.polish,
  fiberGrades: tables.products.fiberGrades,
  adapterTypes: tables.products.adapterTypes,
  pigtails: tables.products.pigtails,
  layoutVariants: tables.products.layoutVariants,
  splice: tables.products.splice,
  frontDoor: tables.products.frontDoor,
};

function toPublic(row: {
  fibers: number | null;
  rackUnits: number | null;
  polish: string[] | null;
  fiberGrades: string[] | null;
  adapterTypes: string[] | null;
  pigtails: string[] | null;
  layoutVariants: string[] | null;
} & Omit<
  PublicProduct,
  "fibersPerRu" | "polish" | "fiberGrades" | "adapterTypes" | "pigtails" | "layoutVariants" | "fibers" | "rackUnits"
>): PublicProduct {
  return {
    ...row,
    fibersPerRu: row.fibers !== null && row.rackUnits ? row.fibers / row.rackUnits : null,
    polish: row.polish ?? [],
    fiberGrades: row.fiberGrades ?? [],
    adapterTypes: row.adapterTypes ?? [],
    pigtails: row.pigtails ?? [],
    layoutVariants: LAYOUT_VARIANTS.filter((v) => row.layoutVariants?.includes(v)),
  } as PublicProduct;
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG_LENGTH = 80;

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(slug);
}

export async function listPublicProducts(): Promise<PublicProduct[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  const rows = await getDb()
    .select(publicColumns)
    .from(tables.products)
    .leftJoin(tables.productImages, eq(tables.productImages.productId, tables.products.id))
    .where(eq(tables.products.published, true))
    .orderBy(asc(tables.products.sortOrder), asc(tables.products.name));
  return rows.map(toPublic);
}

export async function getPublicProduct(slug: string): Promise<PublicProduct | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  if (!isValidSlug(slug)) return null;
  const rows = await getDb()
    .select(publicColumns)
    .from(tables.products)
    .leftJoin(tables.productImages, eq(tables.productImages.productId, tables.products.id))
    .where(and(eq(tables.products.slug, slug), eq(tables.products.published, true)));
  return rows[0] ? toPublic(rows[0]) : null;
}

// When each published product page last changed (for sitemap.xml). Price
// changes are not here: prices live in their own table and are not public.
export async function listProductDates(): Promise<{ slug: string; updatedAt: Date }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return getDb()
    .select({ slug: tables.products.slug, updatedAt: tables.products.updatedAt })
    .from(tables.products)
    .where(eq(tables.products.published, true));
}
