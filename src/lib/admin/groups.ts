import "server-only";
import { and, eq, notExists } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { isValidSlug } from "../catalog";
import { builtInGroups } from "../groups";
import { isSeriesKey } from "../series";

// "Café boxes 2" -> "cafe-boxes-2"; made from the English name. Empty (refused)
// without a Latin letter or with a letter that would be lost, e.g. Cyrillic:
// the address cannot be changed later.
export function groupKeyFrom(name: string): string {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  if (!/[a-z]/.test(plain) || /(?![a-z])\p{L}/u.test(plain)) return "";
  return plain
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
  // Two identical names would be two identical choices in the menu and filter.
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const nameTaken = (["bg", "en"] as const).some((lang) =>
    [...builtInGroups(lang).map((g) => g.name), "Всички", "Без серия"].some((n) =>
      same(n, lang === "bg" ? input.nameBg : input.nameEn),
    ),
  );
  if (nameTaken) return "taken";
  const added = await getDb().select().from(tables.productGroups);
  if (added.some((g) => same(g.nameBg, input.nameBg) || same(g.nameEn, input.nameEn))) return "taken";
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

// Only an empty group can be removed; a model in it keeps it in place. A model
// saved into it at the same moment fails the delete on the foreign key.
export async function deleteGroup(actor: Actor, key: string): Promise<void> {
  const remove = getDb().transaction(async (tx) => {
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
  const deleted = await remove.catch((error: { code?: string; cause?: { code?: string } }) => {
    if ((error.cause?.code ?? error.code) === "23503") return false;
    throw error;
  });
  if (deleted) updateTag("products");
}
