import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import sharp from "sharp";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { MAX_PHOTO_BYTES } from "../photo-limits";

const MAX_SIDE = 1600;

// The first bytes decide, not the file name or the type the browser claims.
// Anything else (SVG, TIFF, PDF...) never reaches the image library.
function isAllowedImage(b: Buffer): boolean {
  return (
    b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP")
  );
}

// Re-encoded to WebP: turned upright, at most 1600 px, transparency kept,
// camera data (EXIF, location) dropped.
async function encode(input: Buffer): Promise<Buffer | null> {
  if (input.length > MAX_PHOTO_BYTES || !isAllowedImage(input)) return null;
  try {
    return await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
  } catch {
    return null;
  }
}

async function findProduct(productId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return null;
  const rows = await getDb()
    .select({ slug: tables.products.slug })
    .from(tables.products)
    .where(eq(tables.products.id, productId));
  return rows[0] ?? null;
}

export async function setProductPhoto(
  actor: Actor,
  productId: string,
  input: Buffer,
): Promise<"ok" | "bad_image" | "not_found"> {
  const product = await findProduct(productId);
  if (!product) return "not_found";
  const data = await encode(input);
  if (!data) return "bad_image";
  const hash = createHash("sha256").update(data).digest("hex");
  await getDb().transaction(async (tx) => {
    const updatedAt = new Date();
    await tx
      .insert(tables.productImages)
      .values({ productId, hash, data, updatedAt })
      .onConflictDoUpdate({ target: tables.productImages.productId, set: { hash, data, updatedAt } });
    await tx.update(tables.products).set({ updatedAt }).where(eq(tables.products.id, productId));
    await writeAudit(tx, actor, {
      action: "product.photo_set",
      targetType: "product",
      targetId: productId,
      details: { slug: product.slug },
    });
  });
  updateTag("products");
  return "ok";
}

export async function removeProductPhoto(actor: Actor, productId: string): Promise<void> {
  const product = await findProduct(productId);
  if (!product) return;
  const removed = await getDb().transaction(async (tx) => {
    const rows = await tx
      .delete(tables.productImages)
      .where(eq(tables.productImages.productId, productId))
      .returning({ productId: tables.productImages.productId });
    if (rows.length === 0) return false;
    await tx.update(tables.products).set({ updatedAt: new Date() }).where(eq(tables.products.id, productId));
    await writeAudit(tx, actor, {
      action: "product.photo_remove",
      targetType: "product",
      targetId: productId,
      details: { slug: product.slug },
    });
    return true;
  });
  if (removed) updateTag("products");
}
