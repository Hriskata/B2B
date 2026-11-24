import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listAdmins } from "@/lib/admin/admins";
import { requireAdmin } from "@/lib/auth/current";
import { canManageAccess } from "@/lib/permissions";
import { setAdminAccessAction, setAdminRoleAction } from "../manage-actions";

export const metadata: Metadata = { title: "Права на достъп (админ)" };

const KIND_LABEL = {
  support: "Поддръжка на сайта",
  owner: "Собственик",
} as const;

// Owners only (24.11.2026): the rights of the other admins. An owner sets
// "view only" or "view and edit" for each, or stops the access altogether
// (the admin can no longer log in and loses every right; it can be restored).
// Everything is checked again on the server in the actions; a support admin
// gets a plain "not found", so the page does not even show that it exists.
export default function AdminAccessPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <h1 className="mb-2">Права на достъп</h1>
      <p className="mb-6 text-sm text-secondary">
        Тук собствениците определят какво може всеки друг администратор: само преглед, преглед и
        редакция, или никакъв достъп. Не можете да променяте собствените си права. Всяка промяна се
        записва в журнала.
      </p>
      <Suspense>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const me = await requireAdmin();
  if (me.kind !== "owner") notFound();
  const canChange = canManageAccess(me);
  const others = (await listAdmins()).filter((a) => a.id !== me.id);

  return (
    <>
      {!canChange && (
        <p className="mb-4 text-sm text-secondary">
          Вашата роля е „Само преглед“, затова можете само да виждате правата, но не и да ги променяте.
        </p>
      )}
      {others.length === 0 ? (
        <p>Няма други администратори.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {others.map((a) => (
            <li key={a.id} className="card card-pad">
              <p className="font-medium">
                {a.email}
                {a.isTest && <span className="pill ml-2 align-middle">тестов акаунт</span>}
              </p>
              <p className="text-sm text-secondary">
                {KIND_LABEL[a.kind]} · {a.status === "active" ? "Активен" : "Достъпът е спрян"}
                {a.status === "active" && ` · ${a.role === "editor" ? "Преглед и редакция" : "Само преглед"}`}
              </p>
              {canChange && (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                  {a.status === "active" && (
                    <form action={setAdminRoleAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="adminId" value={a.id} />
                      <div className="flex flex-col gap-1">
                        <label htmlFor={`role-${a.id}`} className="text-sm font-medium">
                          Роля
                        </label>
                        <select id={`role-${a.id}`} name="role" defaultValue={a.role} className="input">
                          <option value="viewer">Само преглед</option>
                          <option value="editor">Преглед и редакция</option>
                        </select>
                      </div>
                      <button type="submit" className="btn btn-secondary">
                        Запази ролята
                      </button>
                    </form>
                  )}
                  {a.status === "active" ? (
                    <details className="text-sm">
                      <summary className="cursor-pointer underline">Спри достъпа</summary>
                      <form action={setAdminAccessAction} className="mt-2 flex flex-col gap-2">
                        <input type="hidden" name="adminId" value={a.id} />
                        <input type="hidden" name="status" value="blocked" />
                        <p className="text-secondary">
                          {a.email} няма да може да влиза и губи всички права. Можете да върнете достъпа по
                          всяко време.
                        </p>
                        <button type="submit" className="btn btn-secondary w-fit">
                          Да, спри достъпа
                        </button>
                      </form>
                    </details>
                  ) : (
                    <form action={setAdminAccessAction} className="flex flex-col gap-2 text-sm">
                      <input type="hidden" name="adminId" value={a.id} />
                      <input type="hidden" name="status" value="active" />
                      <p className="text-secondary">
                        Ще има отново ролята, която е имал: {a.role === "editor" ? "преглед и редакция" : "само преглед"}.
                        Старите връзки за парола не важат; при нужда му изпратете нова покана.
                      </p>
                      <button type="submit" className="btn btn-secondary w-fit">
                        Върни достъпа
                      </button>
                    </form>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
