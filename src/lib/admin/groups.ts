import "server-only";
import { and, eq, notExists } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { isValidSlug } from "../catalog";
import { isSeriesKey } from "../series";

// "Нова серия 5" -> "nova-seria-5"; made from the English name.
export function groupKeyFrom(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

export async function createGroup(
  actor: Actor,
  input: { nameBg: string; nameEn: string },
): Promise<"ok" | "bad_name" | "taken"> {
  const key = groupKeyFrom(input.nameEn);
  // "none" is the admin tab of models without a series.
  if (!isValidSlug(key) || key === "none") return "bad_name";
  if (isSeriesKey(key)) return "taken";
  const result = await getDb().transaction(async (tx) => {
    const rows = await tx
      .insert(tables.productGroups)
      .values({ key, ...input })
      .onConflictDoNothing()
      .returning({ key: tables.productGroups.key });
    if (rows.length === 0) return "taken" as const;
    await writeAudit(tx, actor, { action: "group.create", targetType: "group", targetId: key, details: input });
    return "ok" as const;
  });
  if (result === "ok") updateTag("products");
  return result;
}

// Only an empty group can be removed; a model in it keeps it in place.
export async function deleteGroup(actor: Actor, key: string): Promise<void> {
  const deleted = await getDb().transaction(async (tx) => {
    const rows = await tx
      .delete(tables.productGroups)
      .where(
        and(
          eq(tables.productGroups.key, key),
          notExists(tx.select().from(tables.products).where(eq(tables.products.groupKey, key))),
        ),
      )
      .returning({ nameBg: tables.productGroups.nameBg });
    if (rows.length === 0) return false;
    await writeAudit(tx, actor, {
      action: "group.delete",
      targetType: "group",
      targetId: key,
      details: { nameBg: rows[0].nameBg },
    });
    return true;
  });
  if (deleted) updateTag("products");
}
