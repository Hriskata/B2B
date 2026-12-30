import "server-only";
import { eq } from "drizzle-orm";
import { getDb, tables } from "@/db";

export const PHOTO_HASH = /^[0-9a-f]{64}$/;

// The bytes of an uploaded photo (WebP). Public: it is what the site shows.
export async function readProductPhoto(hash: string): Promise<Buffer | null> {
  if (!PHOTO_HASH.test(hash)) return null;
  const rows = await getDb()
    .select({ data: tables.productImages.data })
    .from(tables.productImages)
    .where(eq(tables.productImages.hash, hash))
    .limit(1);
  return rows[0]?.data ?? null;
}
