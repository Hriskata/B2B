import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { statusAfterEmailConfirmed } from "../auth/customer";
import { revokeAllSessions } from "../auth/session";

export type CustomerUser = {
  id: string;
  email: string;
  fullName: string | null;
  status: "unverified" | "active" | "blocked" | "pending_review" | "rejected";
  createdAt: Date;
};

export type CustomerCompany = {
  id: string;
  country: string;
  companyNumber: string;
  registryState: string | null;
  registryStatus: string | null;
  name: string;
  blockedAt: Date | null;
  users: CustomerUser[];
};

export async function listCustomers(): Promise<CustomerCompany[]> {
  const db = getDb();
  const companies = await db.select().from(tables.companies).orderBy(asc(tables.companies.name));
  const users = await db.select().from(tables.users).orderBy(asc(tables.users.email));
  return companies.map((c) => ({
    id: c.id,
    country: c.country,
    companyNumber: c.companyNumber,
    registryState: c.registryState,
    registryStatus: c.registryStatus,
    name: c.name,
    blockedAt: c.blockedAt,
    users: users
      .filter((u) => u.companyId === c.id)
      .map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        status: u.status,
        createdAt: u.createdAt,
      })),
  }));
}

const UUID = /^[0-9a-f-]{36}$/i;

// Blocking ends every session of the person at once; unblocking restores the
// state they had: unverified without a confirmed email, otherwise active, or
// pending review or rejected after a manual review (statusAfterEmailConfirmed).
export async function setUserBlocked(
  actor: Actor,
  userId: string,
  blocked: boolean,
): Promise<"ok" | "not_found"> {
  if (!UUID.test(userId)) return "not_found";
  const result = await getDb().transaction(async (tx) => {
    const found = (
      await tx
        .select({ user: tables.users })
        .from(tables.users)
        .where(eq(tables.users.id, userId))
    )[0];
    if (!found) return "not_found" as const;
    const { user } = found;
    const unblocked = user.emailVerifiedAt
      ? statusAfterEmailConfirmed(user)
      : "unverified";
    await tx
      .update(tables.users)
      .set({ status: blocked ? "blocked" : unblocked })
      .where(eq(tables.users.id, userId));
    await writeAudit(tx, actor, {
      action: blocked ? "user.block" : "user.unblock",
      targetType: "user",
      targetId: userId,
      details: { email: user.email },
    });
    return "ok" as const;
  });
  if (result === "ok" && blocked) await revokeAllSessions("user", userId);
  return result;
}

// Blocking a company blocks all its users, including ones added later.
export async function setCompanyBlocked(
  actor: Actor,
  companyId: string,
  blocked: boolean,
): Promise<"ok" | "not_found"> {
  if (!UUID.test(companyId)) return "not_found";
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const company = (
      await tx.select().from(tables.companies).where(eq(tables.companies.id, companyId))
    )[0];
    if (!company) return "not_found" as const;
    await tx
      .update(tables.companies)
      .set({ blockedAt: blocked ? new Date() : null })
      .where(eq(tables.companies.id, companyId));
    await writeAudit(tx, actor, {
      action: blocked ? "company.block" : "company.unblock",
      targetType: "company",
      targetId: companyId,
      details: {
        country: company.country,
        companyNumber: company.companyNumber,
        name: company.name,
      },
    });
    return "ok" as const;
  });
  if (result === "ok" && blocked) {
    const members = await db
      .select({ id: tables.users.id })
      .from(tables.users)
      .where(eq(tables.users.companyId, companyId));
    if (members.length > 0) {
      await db
        .delete(tables.sessions)
        .where(
          // All sessions of this company's users.
          inArray(
            tables.sessions.subjectId,
            members.map((m) => m.id),
          ),
        );
    }
  }
  return result;
}

export type MonthRegistrations = {
  total: number;
  active: number;
  unverified: number;
  pendingReview: number;
  rejected: number;
  blocked: number;
};

// "YYYY-MM" (as an <input type="month"> sends it), or null if it is not one.
export function parseMonth(value: string | undefined): { year: number; month: number } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? "");
  if (!m) return null;
  const year = Number(m[1]);
  if (year < 2000 || year > 2100) return null;
  return { year, month: Number(m[2]) };
}

// Profiles created in one calendar month (Sofia time), in total and by their
// status now. Numbers only.
export async function registrationsInMonth(year: number, month: number): Promise<MonthRegistrations> {
  const start = sql`make_timestamp(${year}, ${month}, 1, 0, 0, 0) at time zone ${SOFIA}`;
  const end = sql`(make_timestamp(${year}, ${month}, 1, 0, 0, 0) + interval '1 month') at time zone ${SOFIA}`;
  const [row] = await getDb()
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`(count(*) filter (where ${tables.users.status} = 'active'))::int`,
      unverified: sql<number>`(count(*) filter (where ${tables.users.status} = 'unverified'))::int`,
      pendingReview: sql<number>`(count(*) filter (where ${tables.users.status} = 'pending_review'))::int`,
      rejected: sql<number>`(count(*) filter (where ${tables.users.status} = 'rejected'))::int`,
      blocked: sql<number>`(count(*) filter (where ${tables.users.status} = 'blocked'))::int`,
    })
    .from(tables.users)
    .where(sql`${tables.users.createdAt} >= ${start} and ${tables.users.createdAt} < ${end}`);
  return row;
}

export type ProfileCounts = {
  total: number;
  active: number;
  unverified: number;
  pendingReview: number;
  rejected: number;
  blocked: number;
  // Created since the start of this month / this year (calendar in Sofia, as
  // in the statistics page).
  newThisMonth: number;
  newThisYear: number;
};

const SOFIA = "Europe/Sofia";

// The counters of the profiles (customer accounts), for the admin portal.
// Numbers only: no names or addresses. One query. "blocked" counts profiles
// blocked on their own; those of a blocked company are counted by their own
// status.
export async function profileCounts(): Promise<ProfileCounts> {
  const [row] = await getDb()
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`(count(*) filter (where ${tables.users.status} = 'active'))::int`,
      unverified: sql<number>`(count(*) filter (where ${tables.users.status} = 'unverified'))::int`,
      pendingReview: sql<number>`(count(*) filter (where ${tables.users.status} = 'pending_review'))::int`,
      rejected: sql<number>`(count(*) filter (where ${tables.users.status} = 'rejected'))::int`,
      blocked: sql<number>`(count(*) filter (where ${tables.users.status} = 'blocked'))::int`,
      newThisMonth: sql<number>`(count(*) filter (where ${tables.users.createdAt} >= date_trunc('month', now() at time zone ${SOFIA}) at time zone ${SOFIA}))::int`,
      newThisYear: sql<number>`(count(*) filter (where ${tables.users.createdAt} >= date_trunc('year', now() at time zone ${SOFIA}) at time zone ${SOFIA}))::int`,
    })
    .from(tables.users);
  return row;
}
