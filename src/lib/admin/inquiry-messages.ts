import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { writeAudit, type Actor } from "../audit";
import { sendMail } from "../mail/send";
import { inquiryReplyMail } from "../mail/templates";
import { hit, LIMITS } from "../rate-limit";
import { setInquiryStatus } from "./inquiries";

// Letters from the admin portal to the customer of an inquiry (D-38, A-43).

export type SendMessageResult = "sent" | "mail_failed" | "not_found" | "inactive_company" | "rate_limited" | "in_progress";

// The recipient always comes from the database, never from the form. A company
// that is inactive in the register can be written to only after its inquiry was
// taken (A-43). The status changes only when the admin asked for it and the
// letter really went out.
export async function sendInquiryMessage(
  actor: Actor,
  input: { inquiryId: string; subject: string; body: string; clientKey: string; markConfirmed: boolean },
): Promise<SendMessageResult> {
  if (!/^[0-9a-f-]{36}$/i.test(input.inquiryId)) return "not_found";
  const db = getDb();
  const [inquiry] = await db
    .select({
      email: tables.users.email,
      lang: tables.inquiries.lang,
      createdAt: tables.inquiries.createdAt,
      companyInactive: tables.inquiries.companyInactive,
      decision: tables.inquiries.decision,
    })
    .from(tables.inquiries)
    .innerJoin(tables.users, eq(tables.users.id, tables.inquiries.userId))
    .where(eq(tables.inquiries.id, input.inquiryId));
  if (!inquiry) return "not_found";
  if (inquiry.companyInactive && inquiry.decision !== "accepted") return "inactive_company";
  if (!(await hit(`inquiry-message:${actor.id}`, LIMITS.inquiryMessagePerAdmin))) return "rate_limited";

  const messageId = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(tables.inquiryMessages)
      .values({
        inquiryId: input.inquiryId,
        adminId: actor.id,
        adminEmail: actor.email,
        subject: input.subject,
        body: input.body,
        clientKey: input.clientKey,
      })
      .onConflictDoNothing({ target: tables.inquiryMessages.clientKey })
      .returning({ id: tables.inquiryMessages.id });
    if (!row) return null;
    // The journal says who wrote and when; the text stays with the inquiry.
    await writeAudit(tx, actor, { action: "inquiry.message", targetType: "inquiry", targetId: input.inquiryId });
    return row.id;
  });
  // The same form was submitted before: say what happened to THAT letter, never
  // "sent" for one that failed or is still on its way.
  if (!messageId) {
    const [earlier] = await db
      .select({ state: tables.inquiryMessages.state })
      .from(tables.inquiryMessages)
      .where(eq(tables.inquiryMessages.clientKey, input.clientKey));
    return earlier?.state === "sent" ? "sent" : earlier?.state === "failed" ? "mail_failed" : "in_progress";
  }

  const ok = await sendMail(
    inquiryReplyMail(inquiry.email, {
      subject: input.subject,
      body: input.body,
      inquiryId: input.inquiryId,
      inquiryDate: inquiry.createdAt,
      lang: inquiry.lang === "en" ? "en" : "bg",
    }),
  );
  await db
    .update(tables.inquiryMessages)
    .set({ state: ok ? "sent" : "failed" })
    .where(eq(tables.inquiryMessages.id, messageId));
  if (!ok) return "mail_failed";
  // Only "received" can become "confirmed"; for any other status nothing changes.
  if (input.markConfirmed) await setInquiryStatus(actor, input.inquiryId, "confirmed");
  return "sent";
}

export async function listInquiryMessages(inquiryIds: string[]) {
  if (inquiryIds.length === 0) return new Map<string, (typeof tables.inquiryMessages.$inferSelect)[]>();
  const rows = await getDb()
    .select()
    .from(tables.inquiryMessages)
    .where(inArray(tables.inquiryMessages.inquiryId, inquiryIds))
    .orderBy(asc(tables.inquiryMessages.createdAt));
  return Map.groupBy(rows, (m) => m.inquiryId);
}
