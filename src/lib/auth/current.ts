import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, tables } from "@/db";
import { can, canManageAccess, type Permission } from "../permissions";
import { readSession, type SessionStage } from "./session";

// These are the only ways server code learns who is logged in. Every page and
// action that needs a user calls one of them; nothing relies on the UI.

export async function getCurrentUser() {
  const session = await readSession("user");
  if (!session || session.stage !== "full") return null;
  const rows = await getDb()
    .select({
      id: tables.users.id,
      email: tables.users.email,
      fullName: tables.users.fullName,
      status: tables.users.status,
      companyId: tables.users.companyId,
      companyName: tables.companies.name,
      companyBlockedAt: tables.companies.blockedAt,
    })
    .from(tables.users)
    .innerJoin(tables.companies, eq(tables.companies.id, tables.users.companyId))
    .where(eq(tables.users.id, session.subjectId));
  const user = rows[0];
  // Blocked or unverified accounts, and accounts of a blocked company, have
  // no access even with a valid cookie.
  return user && user.status === "active" && !user.companyBlockedAt ? user : null;
}

export async function getCurrentAdmin(stage: SessionStage = "full") {
  const session = await readSession("admin");
  if (!session || session.stage !== stage) return null;
  const admin = (
    await getDb().select().from(tables.admins).where(eq(tables.admins.id, session.subjectId))
  )[0];
  if (!admin || admin.status !== "active") return null;
  return {
    id: admin.id,
    email: admin.email,
    role: admin.role,
    kind: admin.kind,
    totpEnabled: !!admin.totpEnabledAt,
    mustChangePassword: admin.passwordMustChange,
  };
}

// Logged in with a complete session, whatever the state of the password.
// Only the password-change page uses it.
export async function requireAdminSession() {
  const admin = await getCurrentAdmin("full");
  if (!admin) redirect("/admin/login");
  return admin;
}

// Every other admin page and action. An admin who still has the default
// password can do nothing but change it.
export async function requireAdmin() {
  const admin = await requireAdminSession();
  if (admin.mustChangePassword) redirect("/admin/change-password");
  return admin;
}

// For Server Actions: the logged-in admin if they hold the permission.
// Not logged in -> redirect to the login. Logged in without the permission ->
// { ok: false }, and nothing must be changed.
export async function authorize(permission: Permission) {
  const admin = await requireAdmin();
  return can(admin.role, permission)
    ? ({ ok: true, admin } as const)
    : ({ ok: false } as const);
}

// For Server Actions that change the rights of other admins: an owner with
// the editor role (see canManageAccess). Same contract as authorize().
export async function authorizeOwner() {
  const admin = await requireAdmin();
  return canManageAccess(admin) ? ({ ok: true, admin } as const) : ({ ok: false } as const);
}
