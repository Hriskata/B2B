import type { Metadata } from "next";
import { Suspense } from "react";
import { listAdmins } from "@/lib/admin/admins";
import { requireAdmin } from "@/lib/auth/current";
import { can, canManageAccess, LEVEL_LABEL, levelOf } from "@/lib/permissions";
import { AddAdminForm } from "./add-admin-form";
import { StatusIcon } from "../inquiries/status-look";
import { resendAdminInviteAction } from "../manage-actions";
import { DeleteAdminForm } from "./delete-form";
import { RoleForm } from "./role-form";
import { ResetTwoFactorForm } from "./reset-form";

export const metadata: Metadata = { title: "Админи" };

const when = new Intl.DateTimeFormat("bg-BG", { dateStyle: "medium", timeZone: "Europe/Sofia" });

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

// New admins are added here (role "Преглед и редакция" and up; a new owner only
// by an owner): they get an
// emailed link to set their own password, which can be sent again while they
// have none. The admin:create script still works too.
async function Content() {
  const me = await requireAdmin();
  const admins = await listAdmins();
  const canReset = can(me.role, "reset_admin_2fa");
  const canManage = can(me.role, "manage_admins");
  // Owners only: add another owner, delete an admin.
  const isOwner = canManageAccess(me);
  return (
    <div className="flex flex-col gap-8">
      {can(me.role, "manage_admins") && (
        <section aria-labelledby="add-admin">
          <h2 id="add-admin" className="mb-3">
            Добавяне на администратор
          </h2>
          <AddAdminForm canAddOwner={isOwner} />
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
              <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
                <dt className="text-secondary">Роля</dt>
                <dd>{LEVEL_LABEL[levelOf(a)]}</dd>
                <dt className="text-secondary">Достъп</dt>
                <dd>{a.status === "active" ? "Активен" : "Спрян"}</dd>
                <dt className="text-secondary">2FA</dt>
                <dd>{a.totpEnabledAt ? "Включена" : "Не е настроена"}</dd>
                <dt className="text-secondary">Парола</dt>
                <dd>{a.passwordMustChange ? "Още не е задал собствена" : "Зададена"}</dd>
                <dt className="text-secondary">Добавен</dt>
                <dd>{when.format(a.createdAt)}</dd>
              </dl>
              {isOwner && a.id !== me.id && a.status === "active" && (
                <div className="mt-3">
                  <RoleForm admin={a} />
                </div>
              )}
              {canManage && a.passwordMustChange && a.status === "active" && (
                <form action={resendAdminInviteAction} className="mt-3">
                  <input type="hidden" name="adminId" value={a.id} />
                  <button type="submit" className="btn btn-tonal">
                    <StatusIcon name="reply" />
                    Изпрати поканата отново
                  </button>
                </form>
              )}
              {canReset && a.id !== me.id && (
                <ResetTwoFactorForm targetId={a.id} targetEmail={a.email} />
              )}
              {isOwner && a.id !== me.id && <DeleteAdminForm targetId={a.id} targetEmail={a.email} />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
