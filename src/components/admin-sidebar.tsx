import { AdminMenu } from "@/app/(bg)/admin/admin-menu";
import { getCurrentAdmin } from "@/lib/auth/current";
import { LEVEL_LABEL, levelOf } from "@/lib/permissions";

// The admin menu, shown on EVERY page (also the public site) to a logged-in
// admin with a complete session, and to nobody else: a guest or a customer
// gets nothing. Reads the session, so it must sit behind Suspense.
export async function AdminSidebar() {
  const admin = await getCurrentAdmin("full");
  if (!admin) return null;
  // An admin who still has the default password can reach only the password
  // change page, so the menu would only lead to redirects.
  if (admin.mustChangePassword) return null;
  return <AdminMenu email={admin.email} role={LEVEL_LABEL[levelOf(admin)]} isOwner={admin.kind === "owner"} />;
}

// Empty space at the end of the page, so the bottom menu bar (phone and
// tablet) never covers the last lines or the footer.
export async function AdminBottomSpace() {
  const admin = await getCurrentAdmin("full");
  if (!admin || admin.mustChangePassword) return null;
  return <div className="h-20 lg:hidden" aria-hidden="true" />;
}
