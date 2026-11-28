import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { after } from "next/server";
import { getDb, tables } from "@/db";
import type { Lang } from "../i18n";
import { companyChangeAdminMail, emailChangeConfirmMail, emailChangeNoticeMail, passwordChangedMail } from "./mail/templates";
import { sendMail } from "./mail/send";
import { activeOwnerEmails } from "./admin/owners";
import { checkCompany } from "./company-check";
import { hashPassword, verifyPassword } from "./password";
import { hit, isLimited, LIMITS, reset } from "./rate-limit";
import { revokeAllSessions, revokeOtherSessions } from "./auth/session";
import { consumeEmailToken, createEmailToken, TOKEN_TTL_SECONDS } from "./auth/tokens";

// The signed-in customer changes their own profile (decided 28.11.2026,
// D-22): name and phone, password, login email (confirmed through the NEW
// address), and the company data (an admin reviews it; the profile keeps the
// old company until then). Every function works on the user id the server
// read from the session, never on an id from the form.

const PG_UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === PG_UNIQUE_VIOLATION || e?.cause?.code === PG_UNIQUE_VIOLATION;
}

export type OwnProfile = {
  email: string;
  fullName: string | null;
  phone: string | null;
  pendingEmail: string | null;
  company: { name: string; country: string; number: string };
  changeRequest: {
    status: "pending" | "approved" | "rejected";
    country: string;
    number: string;
    name: string;
    createdAt: Date;
    decidedAt: Date | null;
  } | null;
};

export async function getOwnProfile(userId: string): Promise<OwnProfile | null> {
  const db = getDb();
  const row = (
    await db
      .select({
        email: tables.users.email,
        fullName: tables.users.fullName,
        phone: tables.users.phone,
        pendingEmail: tables.users.pendingEmail,
        companyName: tables.companies.name,
        country: tables.companies.country,
        number: tables.companies.companyNumber,
      })
      .from(tables.users)
      .innerJoin(tables.companies, eq(tables.companies.id, tables.users.companyId))
      .where(eq(tables.users.id, userId))
  )[0];
  if (!row) return null;
  const request = (
    await db
      .select()
      .from(tables.companyChangeRequests)
      .where(eq(tables.companyChangeRequests.userId, userId))
      .orderBy(desc(tables.companyChangeRequests.createdAt))
      .limit(1)
  )[0];
  const status = request?.status;
  return {
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    pendingEmail: row.pendingEmail,
    company: { name: row.companyName, country: row.country, number: row.number },
    changeRequest:
      request && (status === "pending" || status === "approved" || status === "rejected")
        ? {
            status,
            country: request.country,
            number: request.companyNumber,
            name: request.companyName,
            createdAt: request.createdAt,
            decidedAt: request.decidedAt,
          }
        : null,
  };
}

async function withinChangeLimit(userId: string): Promise<boolean> {
  return hit(`profile:user:${userId}`, LIMITS.profileChangePerUser);
}

export async function updateOwnProfile(
  userId: string,
  input: { fullName: string; phone: string | null },
): Promise<"ok" | "rate_limited"> {
  if (!(await withinChangeLimit(userId))) return "rate_limited";
  await getDb()
    .update(tables.users)
    .set({ fullName: input.fullName, phone: input.phone })
    .where(eq(tables.users.id, userId));
  return "ok";
}

// The current password is asked again for the sensitive changes (password,
// email). Wrong attempts are counted apart from the login, so a stolen
// session cannot be used to guess it freely.
async function currentPasswordOk(user: { id: string; passwordHash: string }, password: string) {
  const key = `profile-pw:${user.id}`;
  if (await isLimited(key, LIMITS.profilePasswordFailuresPerUser.limit)) return "rate_limited" as const;
  if (await verifyPassword(user.passwordHash, password)) {
    await reset(key);
    return "ok" as const;
  }
  await hit(key, LIMITS.profilePasswordFailuresPerUser);
  return "wrong_password" as const;
}

async function ownUser(userId: string) {
  return (await getDb().select().from(tables.users).where(eq(tables.users.id, userId)))[0];
}

// The caller has already checked the new password against the policy.
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  lang: Lang,
): Promise<"ok" | "rate_limited" | "wrong_password"> {
  if (!(await withinChangeLimit(userId))) return "rate_limited";
  const user = await ownUser(userId);
  if (!user) return "wrong_password";
  const check = await currentPasswordOk(user, currentPassword);
  if (check !== "ok") return check;
  const passwordHash = await hashPassword(newPassword);
  await getDb().update(tables.users).set({ passwordHash }).where(eq(tables.users.id, userId));
  // Every other device is signed out; this one stays.
  await revokeOtherSessions("user", userId);
  after(() => sendMail(passwordChangedMail(user.email, lang)));
  return "ok";
}

// Asks for a new login email. The answer is the same whether or not the new
// address already has an account (nothing reveals who is registered); the
// link goes to the NEW address, and the old one is told about the request.
export async function requestEmailChange(
  userId: string,
  newEmail: string,
  password: string,
  lang: Lang,
): Promise<"ok" | "same" | "rate_limited" | "wrong_password"> {
  if (!(await withinChangeLimit(userId))) return "rate_limited";
  const user = await ownUser(userId);
  if (!user) return "wrong_password";
  const check = await currentPasswordOk(user, password);
  if (check !== "ok") return check;
  if (newEmail === user.email) return "same";

  const taken = (await getDb().select({ id: tables.users.id }).from(tables.users).where(eq(tables.users.email, newEmail)))[0];
  if (taken) return "ok";

  await getDb().update(tables.users).set({ pendingEmail: newEmail }).where(eq(tables.users.id, userId));
  const token = await createEmailToken("change_email", "user", userId);
  after(async () => {
    await sendMail(emailChangeConfirmMail(newEmail, token, TOKEN_TTL_SECONDS.change_email / 3600, lang));
    await sendMail(emailChangeNoticeMail(user.email, "requested", lang));
  });
  return "ok";
}

// The link from the NEW address. It does not need a session (the link is the
// proof), uses the token once, and signs every session out.
export async function confirmEmailChange(token: string, lang: Lang): Promise<"ok" | "invalid"> {
  let oldEmail: string | null = null;
  let userId: string | null = null;
  try {
    const done = await getDb().transaction(async (tx) => {
      const id = await consumeEmailToken(token, "change_email", "user", tx);
      if (!id) return false;
      const user = (await tx.select().from(tables.users).where(eq(tables.users.id, id)))[0];
      if (!user?.pendingEmail) return false;
      await tx
        .update(tables.users)
        .set({ email: user.pendingEmail, pendingEmail: null })
        .where(eq(tables.users.id, id));
      oldEmail = user.email;
      userId = id;
      return true;
    });
    if (!done || !userId) return "invalid";
  } catch (error) {
    // Someone took the address in the meantime: the link stays unused.
    if (isUniqueViolation(error)) return "invalid";
    throw error;
  }
  await revokeAllSessions("user", userId);
  const previous: string | null = oldEmail;
  if (previous) after(() => sendMail(emailChangeNoticeMail(previous, "done", lang)));
  return "ok";
}

export async function cancelEmailChange(userId: string): Promise<void> {
  await getDb().update(tables.users).set({ pendingEmail: null }).where(eq(tables.users.id, userId));
}

export type CompanyChangeInput = { country: string; companyName: string; companyNumber: string };

// Records a request; the profile keeps its company until an admin approves.
// A newer request replaces an older one that is still waiting. For a
// Bulgarian number the register is asked first, as at registration: a company
// it does not know is refused with a clear message.
export async function requestCompanyChange(
  user: { id: string; companyId: string },
  input: CompanyChangeInput,
  lang: Lang = "bg",
): Promise<"ok" | "no_change" | "company_not_found" | "rate_limited"> {
  if (!(await withinChangeLimit(user.id))) return "rate_limited";
  const db = getDb();
  const current = (await db.select().from(tables.companies).where(eq(tables.companies.id, user.companyId)))[0];
  if (!current) return "no_change";
  if (
    current.country === input.country &&
    current.companyNumber === input.companyNumber &&
    current.name === input.companyName
  ) {
    return "no_change";
  }
  if (input.country === "BG") {
    const check = await checkCompany(input.companyNumber);
    if (check.kind === "not_found") return "company_not_found";
  }
  await db.transaction(async (tx) => {
    await tx
      .delete(tables.companyChangeRequests)
      .where(
        and(eq(tables.companyChangeRequests.userId, user.id), eq(tables.companyChangeRequests.status, "pending")),
      );
    await tx.insert(tables.companyChangeRequests).values({
      userId: user.id,
      fromCompanyId: user.companyId,
      country: input.country,
      companyNumber: input.companyNumber,
      companyName: input.companyName,
      lang,
    });
  });
  after(() => notifyAdminsOfCompanyChange());
  return "ok";
}

// One mail per active owner, like a registration waiting for review (D-15).
async function notifyAdminsOfCompanyChange(): Promise<void> {
  const owners = await activeOwnerEmails();
  if (owners.length === 0) {
    console.error("No active owner to tell about a company change request");
    return;
  }
  const sent = await Promise.all(owners.map((email) => sendMail(companyChangeAdminMail(email))));
  const failed = sent.filter((ok) => !ok).length;
  if (failed > 0) console.error(`Company change notice not sent to ${failed} owner(s)`);
}

export async function signOutEverywhere(userId: string): Promise<void> {
  await revokeAllSessions("user", userId);
}
