import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { getOwnInquiry } from "@/lib/customer-inquiries";
import { initialFormState } from "@/lib/form-state";
import { LIMITS } from "@/lib/rate-limit";
import { createProduct } from "@/test/catalog-factories";
import { codeFor, createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { mailControl, sentMails } from "@/test/mail-capture";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { sendInquiryMessageAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAdminAs(email: string, role: "viewer" | "editor") {
  const made = await createAdmin({ email, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email, password: PASSWORD })));
  await redirectedTo(async () => adminVerifyAction(initialFormState, fd({ code: await codeFor(made.secret) })));
  return made;
}

async function makeInquiry(options: { lang?: "bg" | "en"; companyInactive?: boolean } = {}) {
  const product = await createProduct();
  const user = await createUser({ email: "klient@firma.bg" });
  const [row] = await getDb()
    .insert(tables.inquiries)
    .values({
      userId: user.id,
      companyId: user.companyId,
      contactName: "Иван Петров",
      phone: "0888123456",
      clientKey: randomUUID(),
      lang: options.lang ?? "bg",
      companyInactive: options.companyInactive ?? false,
    })
    .returning();
  await getDb()
    .insert(tables.inquiryItems)
    .values({ inquiryId: row.id, productId: product.id, productName: product.name, quantity: 5 });
  return { ...row, user };
}

const send = (inquiryId: string, extra: Record<string, string> = {}) =>
  sendInquiryMessageAction(
    initialFormState,
    fd({ inquiryId, clientKey: randomUUID(), subject: "Оферта", body: "Здравейте,\nизпращаме офертата.", ...extra }),
  );
const letters = () => sentMails.filter((m) => m.subject.startsWith("Оферта"));
const saved = () => getDb().select().from(tables.inquiryMessages);
const statusOf = async (id: string) =>
  (await getDb().select().from(tables.inquiries).where(eq(tables.inquiries.id, id)))[0].status;

describeDb("admin writes to the customer of an inquiry", () => {
  it("sends the letter to the customer's own address, records it and writes the journal without the text", async () => {
    const q = await makeInquiry();
    const { admin } = await loginAdminAs("editor@firma.bg", "editor");

    // A recipient sent with the form is ignored.
    const result = await send(q.id, { to: "chuzhd@example.com", email: "chuzhd@example.com" });
    expect(result.status).toBe("success");
    expect(letters()).toHaveLength(1);
    expect(letters()[0].to).toBe("klient@firma.bg");
    expect(letters()[0].subject).toBe(`Оферта [№ ${q.id.slice(0, 8).toUpperCase()}]`);
    expect(letters()[0].text).toContain("изпращаме офертата.");
    expect(letters()[0].text).toContain(`/account/inquiries/${q.id}`);

    expect(await saved()).toMatchObject([{ inquiryId: q.id, adminId: admin.id, state: "sent", subject: "Оферта" }]);
    const audit = (await getDb().select().from(tables.auditLog)).filter((e) => e.action === "inquiry.message");
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain("офертата");
    // The status stays, and the customer's page does not get the letter (A-43).
    expect(await statusOf(q.id)).toBe("received");
    expect(JSON.stringify(await getOwnInquiry(q.user.id, q.id))).not.toContain("офертата");
  });

  it("marks the inquiry confirmed only when asked, and the note follows the customer's language", async () => {
    const q = await makeInquiry({ lang: "en" });
    await loginAdminAs("editor@firma.bg", "editor");
    expect(await redirectedTo(() => send(q.id, { markConfirmed: "on" }))).toBe("/admin/inquiries?status=confirmed");
    expect(await statusOf(q.id)).toBe("confirmed");
    expect(letters()[0].text).toContain("About your inquiry of");
    expect(letters()[0].text).toContain(`/en/account/inquiries/${q.id}`);
  });

  it("a double submit of the same form sends one letter", async () => {
    const q = await makeInquiry();
    await loginAdminAs("editor@firma.bg", "editor");
    const clientKey = randomUUID();
    await Promise.all([send(q.id, { clientKey }), send(q.id, { clientKey })]);
    expect(letters()).toHaveLength(1);
    expect(await saved()).toHaveLength(1);
  });

  it("a letter that did not go out is marked failed, changes no status and can be sent again", async () => {
    const q = await makeInquiry();
    await loginAdminAs("editor@firma.bg", "editor");
    mailControl.fail = true;
    const clientKey = randomUUID();
    expect((await send(q.id, { clientKey, markConfirmed: "on" })).status).toBe("error");
    expect(await saved()).toMatchObject([{ state: "failed" }]);
    expect(await statusOf(q.id)).toBe("received");
    // The same form submitted again must not claim that the letter was sent.
    mailControl.fail = false;
    expect((await send(q.id, { clientKey })).status).toBe("error");
    expect(letters()).toHaveLength(0);
    // A new form sends it.
    expect((await send(q.id)).status).toBe("success");
    expect(letters()).toHaveLength(1);
  });

  it("a viewer, a guest, empty or unsafe input and a made-up id send nothing", async () => {
    const q = await makeInquiry();
    cookieJar.clear();
    await redirectedTo(() => send(q.id));
    await loginAdminAs("viewer@firma.bg", "viewer");
    expect((await send(q.id)).status).toBe("error");
    await loginAdminAs("editor@firma.bg", "editor");
    expect((await send(q.id, { subject: "" })).fieldErrors).toHaveProperty("subject");
    expect((await send(q.id, { subject: "Оферта\r\nBcc: x@y.com" })).fieldErrors).toHaveProperty("subject");
    expect((await send(q.id, { body: "  " })).fieldErrors).toHaveProperty("body");
    expect((await send(q.id, { body: "а".repeat(5001) })).fieldErrors).toHaveProperty("body");
    expect((await send("not-an-id")).status).toBe("error");
    expect(letters()).toHaveLength(0);
    expect(await saved()).toHaveLength(0);
  });

  it("an inactive company can be written to only after its inquiry is taken", async () => {
    const q = await makeInquiry({ companyInactive: true });
    await loginAdminAs("editor@firma.bg", "editor");
    expect((await send(q.id)).status).toBe("error");
    expect(letters()).toHaveLength(0);
    await getDb().update(tables.inquiries).set({ decision: "accepted" }).where(eq(tables.inquiries.id, q.id));
    expect((await send(q.id)).status).toBe("success");
    expect(letters()).toHaveLength(1);
  });

  it("stops after the hourly limit", async () => {
    const q = await makeInquiry();
    await loginAdminAs("editor@firma.bg", "editor");
    for (let i = 0; i < LIMITS.inquiryMessagePerAdmin.limit; i++) await send(q.id);
    expect((await send(q.id)).status).toBe("error");
    expect(letters()).toHaveLength(LIMITS.inquiryMessagePerAdmin.limit);
  });
});
