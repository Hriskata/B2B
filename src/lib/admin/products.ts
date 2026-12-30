import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { isSeriesKey } from "../series";

// Technical data; every value may be unknown (null / empty list).
export type ProductSpecsInput = {
  // A built-in series or an added group.
  series: string | null;
  connector: string | null;
  ports: number | null;
  mpoPorts: number | null;
  fibers: number | null;
  maxFibersVariant: number | null;
  rackUnits: number | null;
  polish: string[];
  fiberGrades: string[];
  adapterTypes: string[];
  pigtails: string[];
  layoutVariants: string[];
  splice: boolean | null;
  frontDoor: boolean | null;
};

const SPEC_FIELDS = [
  "series", "connector", "ports", "mpoPorts", "fibers", "maxFibersVariant", "rackUnits", "polish", "fiberGrades", "adapterTypes", "pigtails", "layoutVariants", "splice", "frontDoor",
] as const;

export type ProductInput = ProductSpecsInput & {
  slug: string;
  name: string;
  description: string;
  // English text; null = none.
  descriptionEn: string | null;
  published: boolean;
  sortOrder: number;
  // Price of one unit in euro cents, or null for "no price yet".
  priceCents: number | null;
};

export type AdminProduct = Omit<ProductInput, "polish" | "fiberGrades" | "adapterTypes" | "pigtails" | "layoutVariants"> & {
  id: string;
  sku: string | null;
  imageHash: string | null;
  polish: string[] | null;
  fiberGrades: string[] | null;
  adapterTypes: string[] | null;
  pigtails: string[] | null;
  layoutVariants: string[] | null;
};

function pickSpecs(input: ProductSpecsInput) {
  const builtIn = isSeriesKey(input.series) ? input.series : null;
  return {
    series: builtIn,
    groupKey: builtIn ? null : input.series,
    connector: input.connector,
    ports: input.ports,
    mpoPorts: input.mpoPorts,
    fibers: input.fibers,
    maxFibersVariant: input.maxFibersVariant,
    rackUnits: input.rackUnits,
    polish: input.polish,
    fiberGrades: input.fiberGrades,
    adapterTypes: input.adapterTypes,
    pigtails: input.pigtails,
    layoutVariants: input.layoutVariants,
    splice: input.splice,
    frontDoor: input.frontDoor,
  };
}

const PG_UNIQUE_VIOLATION = "23505";

// The group chosen in the form was deleted while the product was being saved.
const PG_FOREIGN_KEY_VIOLATION = "23503";

function hasCode(error: unknown, code: string): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === code || e?.cause?.code === code;
}

const selection = {
  id: tables.products.id,
  slug: tables.products.slug,
  sku: tables.products.sku,
  imageHash: tables.productImages.hash,
  name: tables.products.name,
  description: tables.products.description,
  descriptionEn: tables.products.descriptionEn,
  published: tables.products.published,
  sortOrder: tables.products.sortOrder,
  priceCents: tables.productPrices.amountCents,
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

// Admin view: includes unpublished products and prices.
export async function listAdminProducts(): Promise<AdminProduct[]> {
  return getDb()
    .select(selection)
    .from(tables.products)
    .leftJoin(tables.productPrices, eq(tables.productPrices.productId, tables.products.id))
    .leftJoin(tables.productImages, eq(tables.productImages.productId, tables.products.id))
    .orderBy(asc(tables.products.sortOrder), asc(tables.products.name));
}

export async function getAdminProduct(id: string): Promise<AdminProduct | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await getDb()
    .select(selection)
    .from(tables.products)
    .leftJoin(tables.productPrices, eq(tables.productPrices.productId, tables.products.id))
    .leftJoin(tables.productImages, eq(tables.productImages.productId, tables.products.id))
    .where(eq(tables.products.id, id));
  return rows[0] ?? null;
}

export async function createProduct(
  actor: Actor,
  input: ProductInput,
): Promise<{ ok: true; id: string } | { ok: false; error: "slug_taken" | "group_gone" }> {
  try {
    const id = await getDb().transaction(async (tx) => {
      const [row] = await tx
        .insert(tables.products)
        .values({
          slug: input.slug,
          name: input.name,
          description: input.description,
          descriptionEn: input.descriptionEn,
          published: input.published,
          sortOrder: input.sortOrder,
          ...pickSpecs(input),
        })
        .returning({ id: tables.products.id });
      if (input.priceCents !== null) {
        await tx
          .insert(tables.productPrices)
          .values({ productId: row.id, amountCents: input.priceCents });
      }
      await writeAudit(tx, actor, {
        action: "product.create",
        targetType: "product",
        targetId: row.id,
        details: {
          slug: input.slug,
          published: input.published,
          priceCents: input.priceCents,
        },
      });
      return row.id;
    });
    updateTag("products");
    return { ok: true, id };
  } catch (error) {
    if (hasCode(error, PG_UNIQUE_VIOLATION)) return { ok: false, error: "slug_taken" };
    if (hasCode(error, PG_FOREIGN_KEY_VIOLATION)) return { ok: false, error: "group_gone" };
    throw error;
  }
}

// The slug is not editable: it is the public URL of the product.
export async function updateProduct(
  actor: Actor,
  id: string,
  input: Omit<ProductInput, "slug">,
): Promise<"ok" | "not_found" | "group_gone"> {
  const save = getDb().transaction(async (tx) => {
    const current = (
      await tx
        .select(selection)
        .from(tables.products)
        .leftJoin(tables.productPrices, eq(tables.productPrices.productId, tables.products.id))
        .leftJoin(tables.productImages, eq(tables.productImages.productId, tables.products.id))
        .where(eq(tables.products.id, id))
        .for("update", { of: tables.products })
    )[0];
    if (!current) return "not_found" as const;

    const changed = (
      ["name", "description", "descriptionEn", "published", "sortOrder"] as const
    ).filter((field) => current[field] !== input[field]) as string[];
    for (const field of SPEC_FIELDS) {
      if (JSON.stringify(current[field] ?? (field === "polish" || field === "fiberGrades" || field === "adapterTypes" || field === "pigtails" || field === "layoutVariants" ? [] : null)) !== JSON.stringify(input[field])) {
        changed.push(field);
      }
    }

    if (changed.length > 0) {
      await tx
        .update(tables.products)
        .set({
          name: input.name,
          description: input.description,
          descriptionEn: input.descriptionEn,
          published: input.published,
          sortOrder: input.sortOrder,
          ...pickSpecs(input),
          updatedAt: new Date(),
        })
        .where(eq(tables.products.id, id));
      await writeAudit(tx, actor, {
        action: "product.update",
        targetType: "product",
        targetId: id,
        details: { slug: current.slug, fields: changed.join(",") },
      });
    }

    if (current.priceCents !== input.priceCents) {
      if (input.priceCents === null) {
        await tx.delete(tables.productPrices).where(eq(tables.productPrices.productId, id));
      } else {
        await tx
          .insert(tables.productPrices)
          .values({ productId: id, amountCents: input.priceCents })
          .onConflictDoUpdate({
            target: tables.productPrices.productId,
            set: { amountCents: input.priceCents, updatedAt: new Date() },
          });
      }
      await writeAudit(tx, actor, {
        action: "price.change",
        targetType: "product",
        targetId: id,
        details: {
          slug: current.slug,
          fromCents: current.priceCents,
          toCents: input.priceCents,
          currency: "EUR",
        },
      });
    }
    return "ok" as const;
  });
  let result: Awaited<typeof save>;
  try {
    result = await save;
  } catch (error) {
    if (hasCode(error, PG_FOREIGN_KEY_VIOLATION)) return "group_gone";
    throw error;
  }
  if (result === "ok") updateTag("products");
  return result;
}
