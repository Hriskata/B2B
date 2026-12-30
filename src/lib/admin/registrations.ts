import "server-only";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { revokeAllSessions } from "../auth/session";
import { activeOwnerEmails } from "./owners";
import { countryName } from "../company-number";
import { sendMail } from "../mail/send";
import {
  registrationApprovedMail,
  registrationPendingAdminMail,
  registrationRejectedMail,
} from "../mail/templates";

// Manual review of registrations: every foreign company (decided 10.11.2026)
// and every Bulgarian one the register did not confirm as active.

export type PendingRegistration = {
  userId: string;
  email: string;
  fullName: string | null;
  createdAt: Date;
  emailVerifiedAt: Date | null;
  companyName: string;
  country: string;
  companyNumber: string;
  companyBlockedAt: Date | null;
  registryState: string | null;
  registryStatus: string | null;
  registryName: string | null;
  status: string;
  approvedAt: Date | null;
  rejectedAt: Date | null;
};

// The three sections of the page. A profile with an unconfirmed email is in
// none of them yet. "approved" holds both automatic and manual approvals,
// including profiles blocked afterwards.
export type RegistrationGroup = "waiting" | "approved" | "rejected";

export const isRegistrationGroup = (v: unknown): v is RegistrationGroup =>
  v === "waiting" || v === "approved" || v === "rejected";

const users = tables.users;
const IN_GROUP: Record<RegistrationGroup, SQL> = {
  waiting: sql`${users.status} = 'pending_review'`,
  approved: sql`(${users.status} = 'active' or (${users.status} = 'blocked' and ${users.emailVerifiedAt} is not null and (${users.approvedAt} is not null or not ${users.needsReview})))`,
  rejected: sql`${users.status} = 'rejected'`,
};

export async function countRegistrations(): Promise<Record<RegistrationGroup, number>> {
  const [row] = await getDb()
    .select({
      waiting: sql<number>`(count(*) filter (where ${IN_GROUP.waiting}))::int`,
      approved: sql<number>`(count(*) filter (where ${IN_GROUP.approved}))::int`,
      rejected: sql<number>`(count(*) filter (where ${IN_GROUP.rejected}))::int`,
    })
    .from(users);
  return row;
}

// Waiting: the oldest first (all of them). The others: the newest first.
export async function listRegistrations(
  group: RegistrationGroup = "waiting",
  limit = 200,
): Promise<PendingRegistration[]> {
  const query = getDb()
    .select({
      userId: tables.users.id,
      email: tables.users.email,
      fullName: tables.users.fullName,
      createdAt: tables.users.createdAt,
      emailVerifiedAt: tables.users.emailVerifiedAt,
      companyName: tables.companies.name,
      country: tables.companies.country,
      companyNumber: tables.companies.companyNumber,
      companyBlockedAt: tables.companies.blockedAt,
      registryState: tables.companies.registryState,
      registryStatus: tables.companies.registryStatus,
      registryName: tables.companies.registryName,
      status: tables.users.status,
      approvedAt: tables.users.approvedAt,
      rejectedAt: tables.users.rejectedAt,
    })
    .from(tables.users)
    .innerJoin(tables.companies, eq(tables.companies.id, tables.users.companyId))
    .where(IN_GROUP[group]);
  return group === "waiting"
    ? query.orderBy(asc(users.createdAt))
    : query
        .orderBy(desc(sql`coalesce(${users.approvedAt}, ${users.rejectedAt}, ${users.createdAt})`))
        .limit(limit);
}

// One mail per active owner (D-10, D-15).
export async function notifyAdminsOfPendingRegistration(userId: string): Promise<void> {
  const db = getDb();
  const registration = (
    await db
      .select({ country: tables.companies.country })
      .from(tables.users)
      .innerJoin(tables.companies, eq(tables.companies.id, tables.users.companyId))
      .where(eq(tables.users.id, userId))
  )[0];
  if (!registration) return;
  // Only the active owners (D-15); the registration still shows in the portal.
  const owners = await activeOwnerEmails();
  if (owners.length === 0) {
    console.error(`No active owner to tell about registration ${userId}`);
    return;
  }
  // In parallel, so a slow mail server does not keep the customer waiting
  // once per owner. A lost notice is logged without any address.
  const sent = await Promise.all(
    owners.map((email) => sendMail(registrationPendingAdminMail(email, countryName(registration.country)))),
  );
  const failed = sent.filter((ok) => !ok).length;
  if (failed > 0) {
    console.error(`Review notice not sent to ${failed} owner(s) for registration ${userId}`);
  }
}

// Who made the latest decision on each profile, from the journal (userId ->
// admin email). Automatic approvals have no entry.
export async function registrationDeciders(userIds: string[]): Promise<Map<string, string>> {
  if (userIds.length === 0) return new Map();
  const log = tables.auditLog;
  const rows = await getDb()
    .select({ userId: log.targetId, email: log.actorEmail })
    .from(log)
    .where(and(inArray(log.action, ["registration.approve", "registration.reject"]), inArray(log.targetId, userIds)))
    .orderBy(asc(log.createdAt));
  return new Map(rows.map((r) => [r.userId!, r.email])); // the latest wins
}

const UUID = /^[0-9a-f-]{36}$/i;

// Short-lived cookie with the outcome of the last decision, shown once on the
// review page (set by the action, never taken from the address).
export const REVIEW_NOTICE_COOKIE = "odffiber_review_notice";

const FROM_STATUS = { waiting: "pending_review", approved: "active", rejected: "rejected" } as const;

// Decides a waiting registration, or reverses an earlier decision (D-41).
// `from` is the section the admin saw the profile in: if it has moved since,
// nothing is applied. A blocked profile is not moved (unblock it first). The
// customer is told by email after the change is saved.
export async function reviewRegistration(
  actor: Actor,
  userId: string,
  decision: "approve" | "reject",
  from: RegistrationGroup = "waiting",
): Promise<"ok" | "mail_failed" | "not_found"> {
  if (!UUID.test(userId)) return "not_found";
  const approve = decision === "approve";
  if (from === (approve ? "approved" : "rejected")) return "not_found";
  const now = new Date();
  const reviewed = await getDb().transaction(async (tx) => {
    const [user] = await tx
      .update(tables.users)
      .set(
        approve
          ? { status: "active", approvedAt: now, rejectedAt: null }
          : { status: "rejected", rejectedAt: now, approvedAt: null },
      )
      .where(and(eq(tables.users.id, userId), eq(tables.users.status, FROM_STATUS[from])))
      .returning({ email: tables.users.email, companyId: tables.users.companyId });
    if (!user) return null;
    const company = (
      await tx.select().from(tables.companies).where(eq(tables.companies.id, user.companyId))
    )[0];
    await writeAudit(tx, actor, {
      action: approve ? "registration.approve" : "registration.reject",
      targetType: "user",
      targetId: userId,
      details: {
        from,
        email: user.email,
        company: company.name,
        country: company.country,
        companyNumber: company.companyNumber,
        // What the register said when the admin decided.
        registryState: company.registryState,
        registryStatus: company.registryStatus,
      },
    });
    return user;
  });
  if (!reviewed) return "not_found";
  if (!approve) await revokeAllSessions("user", userId);
  // The decision stands either way; the admin is told if the mail did not go.
  const sent = await sendMail(
    approve ? registrationApprovedMail(reviewed.email) : registrationRejectedMail(reviewed.email),
  );
  return sent ? "ok" : "mail_failed";
}
