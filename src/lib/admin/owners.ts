import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, tables } from "@/db";

// Who is told that a company waits for its registration to be confirmed
// (decided 28.11.2026, D-15): only the ACTIVE OWNERS, never the "support"
// admins, and there is no fallback to other admins (unlike the new-inquiry
// mail). An owner whose invite still waits for a password is left out: the
// address may be mistyped.
export async function activeOwnerEmails(): Promise<string[]> {
  const rows = await getDb()
    .select({ email: tables.admins.email })
    .from(tables.admins)
    .where(
      and(
        eq(tables.admins.status, "active"),
        eq(tables.admins.kind, "owner"),
        eq(tables.admins.passwordMustChange, false),
      ),
    );
  return rows.map((r) => r.email);
}
