// What each admin role may do. One place, checked on the SERVER by every
// admin action and page; the UI only hides buttons as a convenience.
//
// Two roles, as decided: "viewer" (view only) and "editor" (view + edit).
// The admin kind (support / owner, decided 13.11.2026) gives no editing
// rights; owners get the inquiry emails. Since 24.11.2026 it also decides who
// may see and use the "Access" page, where the rights of the other admins are
// changed (canManageAccess below): owners only.
// Who may approve registrations and reset another admin's 2FA is an
// assumption of the plan (editor only).

export type AdminRole = "viewer" | "editor";
export type AdminKind = "support" | "owner";

export type Permission =
  | "view" // see products, customers, admins and the journal
  | "edit_catalog" // create/edit products and prices
  | "block_accounts" // block/unblock customers and companies
  | "reset_admin_2fa" // reset another admin's 2FA
  | "manage_admins" // add a new admin
  | "review_registrations" // approve or reject a registration waiting for review
  | "decide_inquiries" // take or decline an inquiry of an inactive company
  | "update_inquiry_status" // confirm, mark as sent or reject an inquiry (the customer sees it)
  | "message_inquiries"; // write to the customer of an inquiry from the portal

const GRANTS: Record<AdminRole, readonly Permission[]> = {
  viewer: ["view"],
  editor: [
    "view",
    "edit_catalog",
    "block_accounts",
    "reset_admin_2fa",
    "manage_admins",
    "review_registrations",
    "decide_inquiries",
    "update_inquiry_status",
    "message_inquiries",
  ],
};

// The three roles the portal shows (D-43). "owner" is stored as the editor
// role plus the owner kind, so it needs no new database value.
export type AdminLevel = AdminRole | "owner";

export const LEVEL_LABEL: Record<AdminLevel, string> = {
  viewer: "Само преглед",
  editor: "Преглед и редакция",
  owner: "Собственик",
};

export const isAdminLevel = (v: unknown): v is AdminLevel => v === "viewer" || v === "editor" || v === "owner";

export function levelOf(admin: { role: AdminRole; kind: AdminKind }): AdminLevel {
  return admin.role === "editor" && admin.kind === "owner" ? "owner" : admin.role;
}

export function fromLevel(level: AdminLevel): { role: AdminRole; kind: AdminKind } {
  return level === "owner" ? { role: "editor", kind: "owner" } : { role: level, kind: "support" };
}

export function can(role: AdminRole, permission: Permission): boolean {
  return GRANTS[role]?.includes(permission) ?? false;
}

// Changing the rights of other admins (role, access) and making someone an
// owner: an owner who may also manage admins (role "editor"). A view-only
// owner can see the page but cannot change anything, and a "support" admin
// cannot make themselves an owner. Checked on the server in every action.
export function canManageAccess(admin: { role: AdminRole; kind: AdminKind }): boolean {
  return admin.kind === "owner" && can(admin.role, "manage_admins");
}
