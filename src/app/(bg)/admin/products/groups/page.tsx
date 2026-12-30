import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listAdminProducts } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/auth/current";
import { listGroups } from "@/lib/groups";
import { can } from "@/lib/permissions";
import { deleteGroupAction } from "../../manage-actions";
import { StatusConfirm } from "../../inquiries/status-confirm";
import { StatusIcon } from "../../inquiries/status-look";
import { AddGroupForm } from "./add-group-form";

export const metadata: Metadata = { title: "Групи продукти (админ)" };

export default function AdminGroupsPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <Link href="/admin/products" className="text-sm underline">
        ← Към продуктите
      </Link>
      <h1 className="mb-2 mt-4">Групи продукти</h1>
      <p className="mb-6 text-sm text-secondary">
        Новата група се появява веднага в менюто „Продукти“, в каталога и във филтъра, а на началната страница след като
        има публикуван продукт. Продукт се слага в група от формата му (поле „Серия“).
      </p>
      <Suspense>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const [groups, products] = await Promise.all([listGroups("bg"), listAdminProducts()]);
  const editor = can(admin.role, "edit_catalog");
  return (
    <div className="flex flex-col gap-8">
      <ul className="flex flex-col gap-3">
        {groups.map((g) => {
          const count = products.filter((p) => p.series === g.key).length;
          return (
            <li key={g.key} className="card card-pad flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">
                  {g.name}
                  {g.builtIn && <span className="pill ml-2 align-middle">вградена</span>}
                </p>
                <p className="text-sm text-secondary">
                  /series/{g.key} · продукти: {count}
                </p>
              </div>
              {editor && !g.builtIn && count === 0 && (
                <StatusConfirm
                  name="delete-group"
                  label={
                    <>
                      <StatusIcon name="rejected" />
                      Изтрий
                    </>
                  }
                  className="btn-outline"
                >
                  <form action={deleteGroupAction} className="mt-2">
                    <input type="hidden" name="key" value={g.key} />
                    <button type="submit" className="btn btn-outline">
                      Да, изтрий групата
                    </button>
                  </form>
                </StatusConfirm>
              )}
            </li>
          );
        })}
      </ul>
      {editor && (
        <section aria-labelledby="add-group">
          <h2 id="add-group" className="mb-3">
            Нова група
          </h2>
          <AddGroupForm />
        </section>
      )}
    </div>
  );
}
