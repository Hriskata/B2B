import { connection } from "next/server";
import { getDict, localePath, type Lang } from "@/i18n";
import { builtInGroups, listGroupsOrBuiltIn, type Group } from "@/lib/groups";
import { CatalogMenu } from "./catalog-menu";

function Menu({ lang, groups }: { lang: Lang; groups: Group[] }) {
  const t = getDict(lang).header;
  return (
    <CatalogMenu
      label={t.products}
      listLabel={t.seriesList}
      all={{ href: localePath(lang, "/products"), label: t.allProducts }}
      groups={groups.map((g) => ({ href: localePath(lang, `/series/${g.key}`), label: g.name }))}
    />
  );
}

// Without a database: what the static HTML holds.
export function BuiltInCatalogMenu({ lang }: { lang: Lang }) {
  return <Menu lang={lang} groups={builtInGroups(lang)} />;
}

export async function FullCatalogMenu({ lang }: { lang: Lang }) {
  await connection();
  return <Menu lang={lang} groups={await listGroupsOrBuiltIn(lang)} />;
}
