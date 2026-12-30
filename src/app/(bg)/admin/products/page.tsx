import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listAdminProducts } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/auth/current";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { listGroups } from "@/lib/groups";

export const metadata: Metadata = { title: "Продукти (админ)" };

export default function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <Suspense>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// One subpage per series, as in the public catalog ("?series="); all by default.
async function Content({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const admin = await requireAdmin();
  const all = await listAdminProducts();
  const raw = (await searchParams).series;
  // "none" lists the models without a series; its tab shows only if there are any.
  const groups = [
    ...(await listGroups("bg")).map((g) => ({ key: g.key, label: g.name })),
    { key: "none", label: "Без серия" },
  ].map((g) => ({
    ...g,
    products: all.filter((p) => (p.series ?? "none") === g.key),
  }));
  const current = groups.find((g) => g.key === raw);
  const products = current ? current.products : all;
  const tabs = [
    { key: undefined, label: "Всички", count: all.length },
    ...groups
      .filter((g) => g.key !== "none" || g.products.length > 0)
      .map((g) => ({ key: g.key, label: g.label, count: g.products.length })),
  ];
  const editor = can(admin.role, "edit_catalog");
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1>Продукти и цени</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/products/groups" className="btn btn-tonal">
            Групи
          </Link>
          {editor && (
            <Link href="/admin/products/new" className="btn btn-primary">
              Нов продукт
            </Link>
          )}
        </div>
      </div>
      <nav aria-label="Серии продукти" className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key ?? "all"}
            href={t.key ? `/admin/products?series=${t.key}` : "/admin/products"}
            aria-current={t.key === current?.key ? "page" : undefined}
            className={`rounded-sm border px-3 py-2 text-sm transition-colors ${
              t.key === current?.key
                ? "border-line-ember bg-raised text-primary"
                : "border-line text-secondary hover:bg-raised hover:text-primary"
            }`}
          >
            {t.label} <span className="ml-1 text-secondary">{t.count}</span>
          </Link>
        ))}
      </nav>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 pr-3">Име</th>
              <th className="py-2 pr-3">Адрес</th>
              <th className="py-2 pr-3">Цена за бройка (с ДДС)</th>
              <th className="py-2 pr-3">Статус</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-line">
                <td className="py-2 pr-3">{p.name}</td>
                <td className="py-2 pr-3 font-mono">{p.slug}</td>
                <td className="py-2 pr-3">
                  {p.priceCents === null
                    ? "-"
                    : formatMoney(p.priceCents, "EUR")}
                </td>
                <td className="py-2 pr-3">
                  {p.published ? "Публикуван" : "Скрит"}
                </td>
                <td className="py-2 text-right">
                  <Link href={`/admin/products/${p.id}`} className="underline">
                    {editor ? "Редакция" : "Преглед"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {products.length === 0 && <p className="py-4">{current ? `Няма продукти в „${current.label}“.` : "Няма продукти."}</p>}
      </div>
    </>
  );
}
