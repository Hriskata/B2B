import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, tables } from "@/db";
import { loginAction } from "@/app/(bg)/(auth)/login/actions";
import { initialFormState } from "@/lib/form-state";
import { mergeItems } from "@/lib/inquiries";
import { createProduct } from "@/test/catalog-factories";
import { companyRegister } from "@/test/company-register";
import { createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { sentMails } from "@/test/mail-capture";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { submitInquiryAction } from "./actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginCustomer(overrides: Parameters<typeof createUser>[0] = {}) {
  const user = await createUser(overrides);
  cookieJar.clear();
  await redirectedTo(() =>
    loginAction(initialFormState, fd({ email: user.email, password: PASSWORD })),
  );
  return user;
}

const form = (overrides: Record<string, string> = {}, items: unknown = [{ slug: "produkt-1", quantity: 2 }]) =>
  fd({
    contactName: "Иван Петров",
    phone: "+359 888 123 456",
    message: "",
    clientKey: randomUUID(),
    items: JSON.stringify(items),
    ...overrides,
  });

const send = (data: FormData) => redirectedTo(() => submitInquiryAction(initialFormState, data));
const inquiryRows = () => getDb().select().from(tables.inquiries);
const itemRows = () => getDb().select().from(tables.inquiryItems);
const inquiryMails = () => sentMails.filter((m) => m.subject.startsWith("Ново запитване"));

describe("mergeItems", () => {
  it("joins the same product in the same settings into one line with the sum; other settings stay apart", () => {
    const line = (slug: string, quantity: number, polish: string | null = null, fibers: number | null = null) => ({
      slug,
      quantity,
      polish,
      fibers,
    });
    expect(
      mergeItems([
        line("a", 1),
        line("b", 3),
        line("a", 4),
        line("c", 1, "SM/UPC", 12),
        line("c", 2, "SM/APC", 12),
        line("c", 5, "SM/UPC", 12),
        line("c", 1, "SM/UPC", 24),
      ]),
    ).toEqual([
      line("a", 5),
      line("b", 3),
      line("c", 6, "SM/UPC", 12),
      line("c", 2, "SM/APC", 12),
      line("c", 1, "SM/UPC", 24),
    ]);
  });
});

describeDb("sending an inquiry", () => {
  it("a guest is sent to the login and nothing is saved", async () => {
    await createProduct();
    cookieJar.clear();
    expect(await send(form())).toBe("/login");
    expect(await inquiryRows()).toHaveLength(0);
  });

  it("saves the inquiry with several products and any quantity from 1, then mails the owners only", async () => {
    await createAdmin({ email: "owner@firma.bg", withTotp: false }).then(({ admin }) =>
      getDb().update(tables.admins).set({ kind: "owner" }).where(eq(tables.admins.id, admin.id)),
    );
    await createAdmin({ email: "support@firma.bg", withTotp: false });
    await createProduct({ slug: "produkt-1", name: "Продукт 1" });
    await createProduct({ slug: "produkt-2", name: "Продукт 2" });
    const user = await loginCustomer();

    const to = await send(
      form({ message: "Срок до края на месеца." }, [
        { slug: "produkt-1", quantity: 1 },
        { slug: "produkt-2", quantity: 250 },
        { slug: "produkt-1", quantity: 2 },
      ]),
    );

    expect(to).toBe("/inquiry/sent");
    const [inquiry] = await inquiryRows();
    expect(inquiry).toMatchObject({
      userId: user.id,
      companyId: user.companyId,
      contactName: "Иван Петров",
      phone: "+359 888 123 456",
      message: "Срок до края на месеца.",
      companyInactive: false,
      decision: null,
    });
    const items = (await itemRows()).sort((a, b) => a.productName.localeCompare(b.productName));
    expect(items.map((i) => [i.productName, i.quantity])).toEqual([
      ["Продукт 1", 3],
      ["Продукт 2", 250],
    ]);
    await vi.waitFor(() => expect(inquiryMails()).toHaveLength(1));
    const [mail] = inquiryMails();
    expect(mail.to).toBe("owner@firma.bg");
    expect(mail.text).toContain("Продукт 2: 250 бр.");
    // Typed by the customer: never in our mail.
    expect(mail.text).not.toContain("Срок до края");
    expect(mail.text).not.toContain("Тест ЕООД");
  });

  it("without an active owner every active admin gets the mail", async () => {
    await createAdmin({ email: "a@firma.bg", withTotp: false });
    await createAdmin({ email: "b@firma.bg", withTotp: false });
    const { admin: blockedOwner } = await createAdmin({ email: "c@firma.bg", withTotp: false, status: "blocked" });
    await getDb().update(tables.admins).set({ kind: "owner" }).where(eq(tables.admins.id, blockedOwner.id));
    await createProduct();
    await loginCustomer();

    await send(form());

    await vi.waitFor(() => expect(inquiryMails()).toHaveLength(2));
    expect(inquiryMails().map((m) => m.to).sort()).toEqual(["a@firma.bg", "b@firma.bg"]);
  });

  it("a second submit of the same form creates nothing new and sends no second mail", async () => {
    await createAdmin({ withTotp: false });
    await createProduct();
    await loginCustomer();
    const clientKey = randomUUID();

    expect(await send(form({ clientKey }))).toBe("/inquiry/sent");
    expect(await send(form({ clientKey }))).toBe("/inquiry/sent");
    // Parallel double click.
    const key2 = randomUUID();
    await Promise.all([send(form({ clientKey: key2 })), send(form({ clientKey: key2 }))]);

    expect(await inquiryRows()).toHaveLength(2);
    await vi.waitFor(() => expect(inquiryMails()).toHaveLength(2));
  });

  it("refuses no product, a quantity under 1 or not whole, and a missing name or phone", async () => {
    await createProduct();
    await loginCustomer();

    for (const items of [[], [{ slug: "produkt-1", quantity: 0 }], [{ slug: "produkt-1", quantity: 1.5 }], "x"]) {
      const state = await submitInquiryAction(initialFormState, form({}, items));
      expect(state.fieldErrors?.items).toBeTruthy();
    }
    const noName = await submitInquiryAction(initialFormState, form({ contactName: " " }));
    expect(noName.fieldErrors?.contactName).toBeTruthy();
    for (const phone of ["", "12345", "phone 123456", "<b>0888123456</b>"]) {
      const state = await submitInquiryAction(initialFormState, form({ phone }));
      expect(state.fieldErrors?.phone).toBeTruthy();
    }
    expect(await inquiryRows()).toHaveLength(0);
  });

  it("refuses a hidden or unknown product and saves nothing", async () => {
    await createProduct({ slug: "skrit", published: false });
    await createProduct({ slug: "produkt-1" });
    await loginCustomer();

    for (const slug of ["skrit", "nyama-takav"]) {
      const state = await submitInquiryAction(
        initialFormState,
        form({}, [
          { slug: "produkt-1", quantity: 1 },
          { slug, quantity: 1 },
        ]),
      );
      expect(state.status).toBe("error");
      expect(state.message).toMatch(/вече не е наличен/);
    }
    expect(await inquiryRows()).toHaveLength(0);
  });

  it("HTML in the fields is kept as plain text (never run)", async () => {
    await createProduct();
    await loginCustomer();
    await send(form({ contactName: "<script>x</script>", message: "<img src=x onerror=alert(1)>" }));
    const [inquiry] = await inquiryRows();
    expect(inquiry.contactName).toBe("<script>x</script>");
    expect(inquiry.message).toBe("<img src=x onerror=alert(1)>");
  });

  it("a company inactive in the register: same answer for the customer, a flag for the admins", async () => {
    await createAdmin({ withTotp: false });
    await createProduct();
    companyRegister.answers.set("123456789", { found: true, status: "INACTIVE", name: "Тест ЕООД" });
    await loginCustomer();

    expect(await send(form())).toBe("/inquiry/sent");

    const [inquiry] = await inquiryRows();
    expect(inquiry).toMatchObject({ companyInactive: true, registryStatus: "INACTIVE" });
    const [company] = await getDb().select().from(tables.companies);
    expect(company.registryState).toBe("inactive");
    await vi.waitFor(() => expect(inquiryMails()).toHaveLength(1));
    expect(inquiryMails()[0].subject).toBe("Ново запитване (неактивна фирма)");
  });

  it("a company the register no longer knows (deleted) is flagged too", async () => {
    await createProduct();
    // The fake register's "not found" counts as confirmed only when NOT_FOUND_CONFIRMED
    // is on; here the stored answer of an earlier check is "not_found".
    const user = await loginCustomer();
    await getDb()
      .update(tables.companies)
      .set({ registryState: "not_found" })
      .where(eq(tables.companies.id, user.companyId));
    companyRegister.answers.set("123456789", "fail");

    expect(await send(form())).toBe("/inquiry/sent");
    expect((await inquiryRows())[0]).toMatchObject({ companyInactive: true, registryStatus: "не е намерена" });
  });

  it("refuses hidden or reversing characters in the name and message; line breaks in the message are fine", async () => {
    await createProduct();
    await loginCustomer();
    const name = await submitInquiryAction(initialFormState, form({ contactName: "Иван \u202EПетров" }));
    expect(name.fieldErrors?.contactName).toBeTruthy();
    const msg = await submitInquiryAction(initialFormState, form({ message: "срок \u202E0888" }));
    expect(msg.fieldErrors?.message).toBeTruthy();
    expect(await inquiryRows()).toHaveLength(0);
    expect(await send(form({ message: "ред 1\r\nред 2" }))).toBe("/inquiry/sent");
    expect((await inquiryRows())[0].message).toBe("ред 1\r\nред 2");
  });

  it("a register that does not answer keeps the last real answer", async () => {
    await createProduct();
    const user = await loginCustomer();
    await getDb()
      .update(tables.companies)
      .set({ registryState: "inactive", registryStatus: "INACTIVE" })
      .where(eq(tables.companies.id, user.companyId));
    companyRegister.answers.set("123456789", "fail");

    await send(form());

    expect((await inquiryRows())[0].companyInactive).toBe(true);
    expect((await getDb().select().from(tables.companies))[0].registryState).toBe("inactive");
  });

  it("a foreign company is not checked in the register", async () => {
    await createProduct();
    await loginCustomer({ country: "DE", companyNumber: "DE123456789", status: "active" });
    await send(form());
    expect(companyRegister.calls).toHaveLength(0);
    expect((await inquiryRows())[0].companyInactive).toBe(false);
  });

  it("a blocked customer cannot send (the session no longer counts)", async () => {
    await createProduct();
    const user = await loginCustomer();
    await getDb().update(tables.users).set({ status: "blocked" }).where(eq(tables.users.id, user.id));
    expect(await send(form())).toBe("/login");
    expect(await inquiryRows()).toHaveLength(0);
  });

  describe("settings of a model (polish, fibers)", () => {
    const variants = { polish: ["SM/UPC", "SM/APC", "MM/UPC"], fibers: 12, maxFibersVariant: 48 };

    it("saves the chosen settings; the same model in other settings is its own line", async () => {
      await createAdmin({ email: "owner@firma.bg", withTotp: false });
      await createProduct({ slug: "odf-12", name: "ODF 12", ...variants });
      await createProduct({ slug: "mpo", name: "MPO", polish: ["MPO/MTP SM"], fibers: 576, maxFibersVariant: 576 });
      await loginCustomer();

      const to = await send(
        form({}, [
          { slug: "odf-12", quantity: 2, polish: "SM/APC", fibers: 24 },
          { slug: "odf-12", quantity: 1, polish: "SM/UPC", fibers: 12 },
          { slug: "odf-12", quantity: 3, polish: "SM/APC", fibers: 24 },
          // One polish variant and no fiber range: nothing to choose.
          { slug: "mpo", quantity: 1 },
        ]),
      );

      expect(to).toBe("/inquiry/sent");
      const lines = (await itemRows())
        .map((i) => [i.productName, i.polish, i.fibers, i.quantity])
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
      expect(lines).toEqual([
        ["MPO", "MPO/MTP SM", null, 1],
        ["ODF 12", "SM/APC", 24, 5],
        ["ODF 12", "SM/UPC", 12, 1],
      ]);
      await vi.waitFor(() => expect(inquiryMails()).toHaveLength(1));
      expect(inquiryMails()[0].text).toContain("- ODF 12 (SM/APC, 24 влакна): 5 бр.");
    });

    it("joins lines that end up the same; a joined line still keeps the 100 000 limit", async () => {
      await createProduct({ slug: "mpo", name: "MPO", polish: ["MPO/MTP SM"], fibers: 576, maxFibersVariant: 576 });
      await loginCustomer();

      // The only polish, once implied and once named: the same line.
      expect(
        await send(
          form({}, [
            { slug: "mpo", quantity: 2 },
            { slug: "mpo", quantity: 3, polish: "MPO/MTP SM" },
          ]),
        ),
      ).toBe("/inquiry/sent");
      expect((await itemRows()).map((i) => [i.polish, i.quantity])).toEqual([["MPO/MTP SM", 5]]);

      const state = await submitInquiryAction(
        initialFormState,
        form({}, [
          { slug: "mpo", quantity: 100_000 },
          { slug: "mpo", quantity: 1 },
        ]),
      );
      expect(state.fieldErrors?.items).toMatch(/до 100\s000 бройки общо/);
      expect(await inquiryRows()).toHaveLength(1);
    });

    it("refuses a missing or unknown polish and a fiber count outside the catalog range", async () => {
      await createProduct({ slug: "odf-12", ...variants });
      await loginCustomer();

      for (const item of [
        { polish: null, fibers: 12 },
        { polish: "SM/XYZ", fibers: 12 },
        { polish: "SM/APC", fibers: 6 },
        { polish: "SM/APC", fibers: 96 },
        { polish: "SM/APC" },
      ]) {
        const state = await submitInquiryAction(initialFormState, form({}, [{ slug: "odf-12", quantity: 1, ...item }]));
        expect(state.fieldErrors?.items).toMatch(/полиране, брой влакна и вариант/);
      }
      // A setting the model does not have at all.
      await createProduct({ slug: "plain" });
      const state = await submitInquiryAction(
        initialFormState,
        form({}, [{ slug: "plain", quantity: 1, polish: "SM/UPC" }]),
      );
      expect(state.fieldErrors?.items).toBeTruthy();
      expect(await inquiryRows()).toHaveLength(0);
    });
  });

  describe("picture variant of a model", () => {
    it("saves the chosen variant, shows it to the admins by mail and refuses a missing or foreign one", async () => {
      await createAdmin({ email: "owner@firma.bg", withTotp: false });
      await createProduct({ slug: "odf-both", name: "Both", layoutVariants: ["standard", "crossed"] });
      await createProduct({ slug: "odf-one", name: "One", layoutVariants: ["crossed"] });
      await loginCustomer();

      // Two variants and none chosen: refused, nothing saved.
      const missing = await submitInquiryAction(initialFormState, form({}, [{ slug: "odf-both", quantity: 1 }]));
      expect(missing.fieldErrors?.items).toBeTruthy();
      // A variant the model is not offered in.
      const foreign = await submitInquiryAction(
        initialFormState,
        form({}, [{ slug: "odf-one", quantity: 1, layout: "standard" }]),
      );
      expect(foreign.fieldErrors?.items).toBeTruthy();
      expect(await inquiryRows()).toHaveLength(0);

      const to = await send(
        form({}, [
          { slug: "odf-both", quantity: 1, layout: "standard" },
          { slug: "odf-both", quantity: 2, layout: "crossed" },
          // The only variant is given without asking.
          { slug: "odf-one", quantity: 1 },
        ]),
      );

      expect(to).toBe("/inquiry/sent");
      const lines = (await itemRows()).map((i) => [i.productName, i.layout, i.quantity]);
      expect(lines).toHaveLength(3);
      expect(lines).toEqual(expect.arrayContaining([["Both", "standard", 1], ["Both", "crossed", 2], ["One", "crossed", 1]]));
      await vi.waitFor(() => expect(inquiryMails()).toHaveLength(1));
      expect(inquiryMails()[0].text).toContain("- Both (Crossed (FOTAG)): 2 бр.");
    });
  });

  it("is limited per customer", async () => {
    await createProduct();
    await loginCustomer();
    // A refused inquiry (unknown product) does not use up the allowance.
    await submitInquiryAction(initialFormState, form({}, [{ slug: "nyama-takav", quantity: 1 }]));
    for (let i = 0; i < 10; i++) expect(await send(form())).toBe("/inquiry/sent");
    const state = await submitInquiryAction(initialFormState, form());
    expect(state.message).toMatch(/Твърде много опити/);
    expect(await inquiryRows()).toHaveLength(10);
  });
});

describeDb("English inquiry", () => {
  const CYRILLIC = /[Ѐ-ӿ]/;

  it("a guest is sent to the English login; a Bulgarian guest to the Bulgarian one", async () => {
    cookieJar.clear();
    expect(await send(form({ lang: "en" }))).toBe("/en/login");
    cookieJar.clear();
    expect(await send(form())).toBe("/login");
  });

  it("answers in English and redirects to the English confirmation page", async () => {
    await createProduct({ slug: "produkt-1" });
    await loginCustomer();
    expect(await send(form({ lang: "en", contactName: "John Smith", phone: "+49 30 1234567" }))).toBe("/en/inquiry/sent");
    expect(await inquiryRows()).toHaveLength(1);
  });

  it("refusals are in English", async () => {
    await createProduct({ slug: "produkt-1" });
    await loginCustomer();
    const run = async (data: FormData) => {
      let state;
      await redirectedTo(async () => {
        state = await submitInquiryAction(initialFormState, data);
      });
      return state as unknown as Awaited<ReturnType<typeof submitInquiryAction>>;
    };
    const en = { lang: "en", contactName: "John Smith" };
    const noItems = await run(form(en, []));
    expect(CYRILLIC.test(JSON.stringify(noItems))).toBe(false);
    expect(noItems.fieldErrors?.items).toMatch(/^Add at least one product/);

    const noPhone = await run(form({ ...en, phone: "abc" }));
    expect(CYRILLIC.test(JSON.stringify(noPhone))).toBe(false);

    const gone = await run(form(en, [{ slug: "not-in-catalog", quantity: 1 }]));
    expect(CYRILLIC.test(JSON.stringify(gone))).toBe(false);
  });
});
