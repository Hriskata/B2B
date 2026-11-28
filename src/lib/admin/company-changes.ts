import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { checkCompany } from "../company-check";
import { isRealAnswer, registryFields } from "../company-check/registry-fields";
import { sendMail } from "../mail/send";
import { companyChangeRejectedMail } from "../mail/templates";

// Review of the company data a customer asked to change (D-22). Until an
// admin approves, the profile keeps its old company. The decision is final.

export type PendingCompanyChange = {
  id: string;
  createdAt: Date;
  userEmail: string;
  userName: string | null;
  from: { name: string; country: string; number: string };
  to: { name: string; country: string; number: string };
  // The company with the requested country and number already exists.
  targetExists: boolean;
  targetBlockedAt: Date | null;
};

export async function listPendingCompanyChanges(): Promise<PendingCompanyChange[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: tables.companyChangeRequests.id,
      createdAt: tables.companyChangeRequests.createdAt,
      userEmail: tables.users.email,
      userName: tables.users.fullName,
      fromName: tables.companies.name,
      fromCountry: tables.companies.country,
      fromNumber: tables.companies.companyNumber,
      toName: tables.companyChangeRequests.companyName,
      toCountry: tables.companyChangeRequests.country,
      toNumber: tables.companyChangeRequests.companyNumber,
    })
    .from(tables.companyChangeRequests)
    .innerJoin(tables.users, eq(tables.users.id, tables.companyChangeRequests.userId))
    .innerJoin(tables.companies, eq(tables.companies.id, tables.companyChangeRequests.fromCompanyId))
    .where(eq(tables.companyChangeRequests.status, "pending"))
    .orderBy(asc(tables.companyChangeRequests.createdAt));
  const result: PendingCompanyChange[] = [];
  for (const r of rows) {
    const target = (
      await db
        .select({ blockedAt: tables.companies.blockedAt })
        .from(tables.companies)
        .where(and(eq(tables.companies.country, r.toCountry), eq(tables.companies.companyNumber, r.toNumber)))
    )[0];
    result.push({
      id: r.id,
      createdAt: r.createdAt,
      userEmail: r.userEmail,
      userName: r.userName,
      from: { name: r.fromName, country: r.fromCountry, number: r.fromNumber },
      to: { name: r.toName, country: r.toCountry, number: r.toNumber },
      targetExists: !!target,
      targetBlockedAt: target?.blockedAt ?? null,
    });
  }
  return result;
}

export type CompanyChangeDecision = "approved" | "rejected";

// Approve: the profile moves to the company with the requested country and
// number (made if it does not exist; an existing company keeps its stored
// name, as for a second profile of a company), or, when only the name
// differs, the name of its own company is updated. A company an admin has
// blocked cannot be approved into (the profile would be locked out).
// Reject: nothing changes. Only a request still pending is decided, once.
export async function reviewCompanyChange(
  actor: Actor,
  requestId: string,
  decision: CompanyChangeDecision,
): Promise<"ok" | "not_found" | "company_blocked"> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return "not_found";
  let registryCheckFor: { companyId: string; number: string } | null = null;
  const result = await getDb().transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(tables.companyChangeRequests)
      .where(and(eq(tables.companyChangeRequests.id, requestId), eq(tables.companyChangeRequests.status, "pending")))
      .for("update");
    if (!request) return "not_found" as const;

    if (decision === "approved") {
      const user = (await tx.select().from(tables.users).where(eq(tables.users.id, request.userId)))[0];
      if (!user) return "not_found" as const;
      const own = (await tx.select().from(tables.companies).where(eq(tables.companies.id, user.companyId)))[0];
      const sameCompany = own && own.country === request.country && own.companyNumber === request.companyNumber;
      if (sameCompany) {
        // Only the name changes.
        await tx.update(tables.companies).set({ name: request.companyName }).where(eq(tables.companies.id, own.id));
      } else {
        await tx
          .insert(tables.companies)
          .values({ country: request.country, companyNumber: request.companyNumber, name: request.companyName })
          .onConflictDoNothing({ target: [tables.companies.country, tables.companies.companyNumber] });
        const target = (
          await tx
            .select()
            .from(tables.companies)
            .where(
              and(
                eq(tables.companies.country, request.country),
                eq(tables.companies.companyNumber, request.companyNumber),
              ),
            )
        )[0];
        if (target.blockedAt) return "company_blocked" as const;
        await tx.update(tables.users).set({ companyId: target.id }).where(eq(tables.users.id, user.id));
        if (request.country === "BG") registryCheckFor = { companyId: target.id, number: target.companyNumber };
      }
    }

    await tx
      .update(tables.companyChangeRequests)
      .set({ status: decision, decidedAt: new Date(), decidedByAdminId: actor.id })
      .where(eq(tables.companyChangeRequests.id, requestId));
    await writeAudit(tx, actor, {
      action: decision === "approved" ? "company_change.approve" : "company_change.reject",
      targetType: "user",
      targetId: request.userId,
      details: { from: request.fromCompanyId, country: request.country },
    });
    return "ok" as const;
  });

  // The register answer for the new Bulgarian company is only a note for the
  // admins; failing to get it must not undo the decision.
  const pending = registryCheckFor as { companyId: string; number: string } | null;
  if (result === "ok" && pending) {
    try {
      const check = await checkCompany(pending.number);
      if (isRealAnswer(check)) {
        await getDb()
          .update(tables.companies)
          .set(registryFields(check))
          .where(eq(tables.companies.id, pending.companyId));
      }
    } catch {
      console.error("Company change: the register answer could not be stored on the company");
    }
  }
  return result;
}

// The email to the customer about a REJECTED request (decided 28.11.2026);
// an approval sends nothing. In the language of the page the request came
// from, with no company data in it. A lost mail is logged without the
// address: the decision is saved and the settings page shows it anyway.
export async function notifyCustomerOfRejectedCompanyChange(requestId: string): Promise<void> {
  const row = (
    await getDb()
      .select({ email: tables.users.email, lang: tables.companyChangeRequests.lang })
      .from(tables.companyChangeRequests)
      .innerJoin(tables.users, eq(tables.users.id, tables.companyChangeRequests.userId))
      .where(and(eq(tables.companyChangeRequests.id, requestId), eq(tables.companyChangeRequests.status, "rejected")))
  )[0];
  if (!row) return;
  const ok = await sendMail(companyChangeRejectedMail(row.email, row.lang === "en" ? "en" : "bg"));
  if (!ok) console.error(`Company change rejection mail not sent for request ${requestId}`);
}
