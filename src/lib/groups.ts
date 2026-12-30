import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, tables } from "@/db";
import type { Lang } from "@/i18n";
import { isSeriesKey, SERIES_KEYS, seriesName } from "./series";

// The groups of the public catalog: the built-in series and the ones added in
// the admin portal (D-45). The built-in ones need no database.

export type Group = { key: string; name: string; builtIn: boolean };

export function builtInGroups(lang: Lang): Group[] {
  return SERIES_KEYS.map((key) => ({ key, name: seriesName(key, lang)!, builtIn: true }));
}

async function addedGroups() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return getDb().select().from(tables.productGroups).orderBy(asc(tables.productGroups.createdAt));
}

// Reads the database: call only at request time (after connection()).
export async function listGroups(lang: Lang): Promise<Group[]> {
  const added = await addedGroups();
  return [
    ...builtInGroups(lang),
    ...added.map((g) => ({ key: g.key, name: lang === "en" ? g.nameEn : g.nameBg, builtIn: false })),
  ];
}

// For public chrome (header menu, catalog links): a database failure must not
// take the page down, so it shows the built-in groups. The catch stays outside
// "use cache", or the short list would be cached.
export async function listGroupsOrBuiltIn(lang: Lang): Promise<Group[]> {
  try {
    return await listGroups(lang);
  } catch {
    console.error("catalog groups could not be read");
    return builtInGroups(lang);
  }
}

export async function groupName(key: string | null, lang: Lang): Promise<string | null> {
  if (key === null) return null;
  if (isSeriesKey(key)) return seriesName(key, lang);
  return (await listGroups(lang)).find((g) => g.key === key)?.name ?? null;
}

// Uncached, for proxy.ts (the 404 decision).
export async function groupExists(key: string): Promise<boolean> {
  if (isSeriesKey(key)) return true;
  const rows = await getDb()
    .select({ key: tables.productGroups.key })
    .from(tables.productGroups)
    .where(eq(tables.productGroups.key, key))
    .limit(1);
  return rows.length === 1;
}
