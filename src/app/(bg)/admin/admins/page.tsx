import type { Metadata } from "next";
import { Suspense } from "react";
import { listAdmins } from "@/lib/admin/admins";
import { requireAdmin } from "@/lib/auth/current";
import { can, canManageAccess } from "@/lib/permissions";
import { AddAdminForm } from "./add-admin-form";
import { resendAdminInviteAction, setAdminKindAction } from "../manage-actions";
import { ResetTwoFactorForm } from "./reset-form";

export const metadata: Metadata = { title: "Админи" };

const ROLE_LABEL = {
  viewer: "Само преглед",
  editor: "Преглед и редакция",
} as const;

const KIND_LABEL = {
  support: "Поддръжка на сайта",
  owner: "Собственик",
} as const;

export default function AdminAdminsPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <h1 className="mb-6">Администратори</h1>
      <Suspense>
        <Content />
      </Suspense>
    </main>
  );
}

// New admins are added here (role "Преглед и редакция" only; a new owner only by an
// owner): they get an
// emailed link to set their own password, which can be sent again while they
// have none. The admin:create script still works too.
async function Content() {
  const me = await requireAdmin();
  const admins = await listAdmins();
  const canReset = can(me.role, "reset_admin_2fa");
  const canManage = can(me.role, "manage_admins");
  // Owners only: the type decides who may use the access page.
  const canSetKind = canManageAccess(me);
  return (
    <div className="flex flex-col gap-8">
      {can(me.role, "manage_admins") && (
        <section aria-labelledby="add-admin">
          <h2 id="add-admin" className="mb-3">
            Добавяне на администратор
          </h2>
          <AddAdminForm canAddOwner={canSetKind} />
        </section>
      )}
      <section aria-labelledby="admin-list">
        <h2 id="admin-list" className="mb-3">
          Списък
        </h2>
        <ul className="flex flex-col gap-4">
          {admins.map((a) => (
            <li key={a.id} className="card card-pad">
              <p className="font-medium">
                {a.email}
                {a.id === me.id && (
                  <span className="ml-2 text-sm font-normal">(вие)</span>
                )}
                {a.isTest && (
                  <span className="pill ml-2 align-middle">тестов акаунт</span>
                )}
              </p>
              <p className="text-sm text-secondary">
                {KIND_LABEL[a.kind]} · {ROLE_LABEL[a.role]} ·{" "}
                {a.status === "active" ? "Активен" : "Достъпът е спрян"} · 2FA:{" "}
                {a.totpEnabledAt ? "включена" : "не е настроена"}
                {a.passwordMustChange && " · още не е задал собствена парола"}
              </p>
              {canManage && a.passwordMustChange && a.status === "active" && (
                <form action={resendAdminInviteAction} className="mt-2 text-sm">
                  <input type="hidden" name="adminId" value={a.id} />
                  <button type="submit" className="underline">
                    Изпрати поканата отново
                  </button>
                </form>
              )}
              {canSetKind && a.id !== me.id && (
                <form action={setAdminKindAction} className="mt-2 text-sm">
                  <input type="hidden" name="adminId" value={a.id} />
                  <input type="hidden" name="kind" value={a.kind === "owner" ? "support" : "owner"} />
                  <button type="submit" className="underline">
                    {a.kind === "owner"
                      ? "Направи „Поддръжка на сайта“ (без имейли за запитвания и без „Права на достъп“)"
                      : "Направи „Собственик“ (получава имейли за запитвания и вижда „Права на достъп“)"}
                  </button>
                </form>
              )}
              {canReset && a.id !== me.id && (
                <ResetTwoFactorForm targetId={a.id} targetEmail={a.email} />
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
