import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogFiltersForm } from "@/components/catalog-filters";
import { ProductCard } from "@/components/product-card";
import { getDict, localePath, type Lang } from "@/i18n";
import { listPublicProducts } from "@/lib/catalog";
import { applyFilters, parseFilters } from "@/lib/catalog-filter";
import { connectorsInUse } from "@/lib/connectors";
import { pageUrl } from "@/lib/page-meta";
import { itemListJsonLd, serializeJsonLd } from "@/lib/seo";
import { builtInGroups, listGroups, listGroupsOrBuiltIn, type Group } from "@/lib/groups";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function CatalogView({
  lang,
  searchParams,
}: {
  lang: Lang;
  searchParams: SearchParams;
}) {
  const t = getDict(lang).catalog;
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8 sm:py-12">
      <section className="mb-8 max-w-2xl sm:mb-12">
        <h1>{t.title}</h1>
        <p className="mt-3 text-lg text-secondary">{t.intro}</p>
        {/* The built-in series are in the static HTML; added groups stream in. */}
        <Suspense fallback={<GroupNav lang={lang} groups={builtInGroups(lang)} />}>
          <AllGroupNav lang={lang} />
        </Suspense>
      </section>
      <Suspense fallback={<GridSkeleton />}>
        <Catalog lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function GroupNav({ lang, groups }: { lang: Lang; groups: Group[] }) {
  return (
    <nav aria-label={getDict(lang).catalog.seriesNav} className="mt-4 flex flex-wrap gap-2">
      {groups.map((g) => (
        <Link key={g.key} href={localePath(lang, `/series/${g.key}`)} className="pill">
          {g.name}
        </Link>
      ))}
    </nav>
  );
}

async function AllGroupNav({ lang }: { lang: Lang }) {
  await connection();
  return <GroupNav lang={lang} groups={await listGroupsOrBuiltIn(lang)} />;
}

// Runs at request time (so the build needs no database); the product list
// itself is cached and shared, and carries no prices.
async function Catalog({
  lang,
  searchParams,
}: {
  lang: Lang;
  searchParams: SearchParams;
}) {
  await connection();
  const t = getDict(lang).catalog;
  const [all, groups] = await Promise.all([listPublicProducts(), listGroups(lang)]);
  if (all.length === 0) {
    return <p>{t.empty}</p>;
  }
  const filters = parseFilters(await searchParams, groups.map((g) => g.key));
  const products = applyFilters(all, filters);
  return (
    <>
      <CatalogFiltersForm filters={filters} lang={lang} connectors={connectorsInUse(all)} groups={groups} />
      <p className="mb-4 text-sm text-secondary" aria-live="polite">
        {t.shown(products.length, all.length)}
      </p>
      {products.length === 0 && <p>{t.noMatches}</p>}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <ProductCard key={product.slug} product={product} lang={lang} />
        ))}
      </ul>
      {/* Every published model (not only the filtered ones), for search
          engines and AI answers. Escaped by serializeJsonLd; no price. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            itemListJsonLd(
              t.title,
              all.map((p) => ({ name: p.name, url: pageUrl(lang, `/products/${p.slug}`) })),
            ),
          ),
        }}
      />
    </>
  );
}

function GridSkeleton() {
  return (
    <ul
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden
    >
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="h-72 animate-pulse rounded-lg bg-card" />
      ))}
    </ul>
  );
}
