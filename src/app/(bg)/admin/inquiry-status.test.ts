import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, tables } from "@/db";
import { countInquiriesByStatus, listInquiries } from "@/lib/admin/inquiries";
import { getOwnInquiry, listOwnInquiries } from "@/lib/customer-inquiries";
import { initialFormState } from "@/lib/form-state";
import { createProduct } from "@/test/catalog-factories";
import { codeFor, createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { sentMails } from "@/test/mail-capture";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { setInquiryStatusAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAdminAs(email: string, role: "viewer" | "editor") {
  const made = await createAdmin({ email, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email, password: PASSWORD })));
  await redirectedTo(async () => adminVerifyAction(initialFormState, fd({ code: await codeFor(made.secret) })));
  return made;
}

async function makeInquiry(
  user: { id: string; companyId: string },
  productId: string,
  name: string,
  options: { lang?: "bg" | "en"; companyInactive?: boolean } = {},
) {
  const [row] = await getDb()
    .insert(tables.inquiries)
    .values({
      userId: user.id,
      companyId: user.companyId,
      contactName: "Иван Петров",
      phone: "0888123456",
      message: "тайна бележка",
      clientKey: randomUUID(),
      lang: options.lang ?? "bg",
      companyInactive: options.companyInactive ?? false,
      registryStatus: options.companyInactive ? "код 77" : null,
      decision: options.companyInactive ? "declined" : null,
    })
    .returning();
  await getDb().insert(tables.inquiryItems).values({ inquiryId: row.id, productId, productName: name, quantity: 5 });
  await getDb().insert(tables.inquiryStatusHistory).values({ inquiryId: row.id, status: "received" });
  return row;
}

const statusOf = async (id: string) =>
  (await getDb().select().from(tables.inquiries).where(eq(tables.inquiries.id, id)))[0].status;
const statusMails = () => sentMails.filter((m) => /Запитването ви е|Your inquiry has been/.test(m.subject));

describeDb("admin sets the status of an inquiry", () => {
  it("confirm sends no email; sent and rejected email the customer once; final statuses cannot change", async () => {
    const p = await createProduct();
    const user = await createUser({ email: "klient@firma.bg" });
    const a = await makeInquiry(user, p.id, p.name);
    const b = await makeInquiry(user, p.id, p.name);
    const { admin } = await loginAdminAs("editor@firma.bg", "editor");

    await setInquiryStatusAction(fd({ inquiryId: a.id, status: "confirmed" }));
    expect(await statusOf(a.id)).toBe("confirmed");
    expect(statusMails()).toHaveLength(0);

    await setInquiryStatusAction(fd({ inquiryId: a.id, status: "sent" }));
    expect(await statusOf(a.id)).toBe("sent");
    // The mail goes out after the answer (after()), so it is awaited here.
    await vi.waitFor(() => expect(statusMails()).toHaveLength(1));
    expect(statusMails()[0]).toMatchObject({ to: "klient@firma.bg", subject: "Запитването ви е обработено и изпратено" });
    expect(statusMails()[0].text).toContain(`/account/inquiries/${a.id}`);

    // Final: neither another status nor a second email.
    await setInquiryStatusAction(fd({ inquiryId: a.id, status: "rejected" }));
    await setInquiryStatusAction(fd({ inquiryId: a.id, status: "sent" }));
    expect(await statusOf(a.id)).toBe("sent");
    expect(statusMails()).toHaveLength(1);

    // Straight from received to rejected.
    await setInquiryStatusAction(fd({ inquiryId: b.id, status: "rejected" }));
    expect(await statusOf(b.id)).toBe("rejected");
    await vi.waitFor(() => expect(statusMails()).toHaveLength(2));
    expect(statusMails()[1].subject).toBe("Запитването ви е отхвърлено");

    const history = await getDb()
      .select()
      .from(tables.inquiryStatusHistory)
      .where(eq(tables.inquiryStatusHistory.inquiryId, a.id));
    expect(history.map((h) => h.status).sort()).toEqual(["confirmed", "received", "sent"]);
    expect(history.find((h) => h.status === "sent")?.changedByAdminId).toBe(admin.id);
    const audit = (await getDb().select().from(tables.auditLog)).filter((e) => e.action === "inquiry.status");
    expect(audit).toHaveLength(3);
  });

  it("the email follows the language of the inquiry and lists products only", async () => {
    const p = await createProduct();
    const user = await createUser({ email: "client@firm.com" });
    const q = await makeInquiry(user, p.id, p.name, { lang: "en", companyInactive: true });
    await loginAdminAs("editor@firma.bg", "editor");
    await setInquiryStatusAction(fd({ inquiryId: q.id, status: "rejected" }));
    await vi.waitFor(() => expect(statusMails()).toHaveLength(1));
    const mail = statusMails()[0];
    expect(mail.subject).toBe("Your inquiry has been rejected");
    expect(mail.text).toContain("/en/account/inquiries/");
    expect(mail.text).toContain(p.name);
    // Nothing typed by the customer and nothing about the company flag.
    expect(mail.text).not.toContain("тайна бележка");
    expect(mail.text).not.toContain("код 77");
  });

  it("a viewer, a made-up status and a made-up id change nothing", async () => {
    const p = await createProduct();
    const user = await createUser();
    const q = await makeInquiry(user, p.id, p.name);
    await loginAdminAs("viewer@firma.bg", "viewer");
    await setInquiryStatusAction(fd({ inquiryId: q.id, status: "sent" }));
    await loginAdminAs("editor@firma.bg", "editor");
    await setInquiryStatusAction(fd({ inquiryId: q.id, status: "received" }));
    await setInquiryStatusAction(fd({ inquiryId: q.id, status: "done" }));
    await setInquiryStatusAction(fd({ inquiryId: "not-an-id", status: "sent" }));
    expect(await statusOf(q.id)).toBe("received");
    expect(statusMails()).toHaveLength(0);
  });
});

describeDb("the customer sees only their own inquiries", () => {
  it("another customer's inquiry is not found, and the admin-only fields never leave", async () => {
    const p = await createProduct();
    const mine = await createUser({ email: "moj@firma.bg", companyNumber: "111111111" });
    const other = await createUser({ email: "drug@firma.bg", companyNumber: "222222222" });
    const q1 = await makeInquiry(mine, p.id, p.name, { companyInactive: true });
    const q2 = await makeInquiry(other, p.id, p.name);

    expect((await listOwnInquiries(mine.id)).map((i) => i.id)).toEqual([q1.id]);
    expect(await getOwnInquiry(mine.id, q2.id)).toBeNull();
    expect(await getOwnInquiry(mine.id, "not-an-id")).toBeNull();

    const own = await getOwnInquiry(mine.id, q1.id);
    expect(own?.history.map((h) => h.status)).toEqual(["received"]);
    const json = JSON.stringify([own, await listOwnInquiries(mine.id)]);
    for (const secret of ["companyInactive", "registryStatus", "decision", "код 77", "declined"]) {
      expect(json).not.toContain(secret);
    }
  });
});

describeDb("admin inquiry tabs", () => {
  it("lists and counts inquiries per status, and an inquiry moves to its new tab", async () => {
    const p = await createProduct();
    const user = await createUser({ email: "klient@firma.bg" });
    const a = await makeInquiry(user, p.id, p.name);
    const b = await makeInquiry(user, p.id, p.name);
    await loginAdminAs("editor@firma.bg", "editor");

    expect(await countInquiriesByStatus()).toEqual({ received: 2, confirmed: 0, sent: 0, rejected: 0 });
    await setInquiryStatusAction(fd({ inquiryId: a.id, status: "confirmed" }));

    expect(await countInquiriesByStatus()).toEqual({ received: 1, confirmed: 1, sent: 0, rejected: 0 });
    expect((await listInquiries(200, "received")).map((q) => q.id)).toEqual([b.id]);
    expect((await listInquiries(200, "confirmed")).map((q) => q.id)).toEqual([a.id]);
    expect(await listInquiries(200, "sent")).toHaveLength(0);
    expect(await listInquiries(200)).toHaveLength(2);
  });
});
