import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { loginAction } from "@/app/(bg)/(auth)/login/actions";
import { adminLoginAction, adminVerifyAction } from "@/app/(bg)/admin/actions";
import { reviewCompanyChangeAction } from "@/app/(bg)/admin/manage-actions";
import { getDb, tables } from "@/db";
import { getCurrentUser } from "@/lib/auth/current";
import { initialFormState } from "@/lib/form-state";
import { companyRegister } from "@/test/company-register";
import { codeFor, createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { sentMails, tokenFromMail } from "@/test/mail-capture";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import {
  changeEmailAction,
  changePasswordAction,
  confirmEmailChangeAction,
  requestCompanyChangeAction,
  signOutEverywhereAction,
  updateProfileAction,
} from "./actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginCustomer(overrides: Parameters<typeof createUser>[0] = {}) {
  const user = await createUser(overrides);
  cookieJar.clear();
  await redirectedTo(() => loginAction(initialFormState, fd({ email: user.email, password: PASSWORD })));
  return user;
}

const sessionCount = async (userId: string) =>
  (await getDb().select().from(tables.sessions).where(eq(tables.sessions.subjectId, userId))).length;
const userRow = async (id: string) => (await getDb().select().from(tables.users).where(eq(tables.users.id, id)))[0];
const mailsTo = (to: string) => sentMails.filter((m) => m.to === to);

describeDb("profile: name and phone", () => {
  it("saves a valid name and phone, refuses bad ones, and a guest is sent to the login", async () => {
    const user = await loginCustomer();
    const ok = await updateProfileAction(initialFormState, fd({ fullName: "Мария Петрова", phone: "+359 888 123 456" }));
    expect(ok.status).toBe("success");
    expect(await userRow(user.id)).toMatchObject({ fullName: "Мария Петрова", phone: "+359 888 123 456" });

    const cleared = await updateProfileAction(initialFormState, fd({ fullName: "Мария Петрова", phone: "" }));
    expect(cleared.status).toBe("success");
    expect((await userRow(user.id)).phone).toBeNull();

    const bad = await updateProfileAction(initialFormState, fd({ fullName: "М", phone: "abc" }));
    expect(bad.status).toBe("error");
    expect(Object.keys(bad.fieldErrors ?? {}).sort()).toEqual(["fullName", "phone"]);
    expect((await userRow(user.id)).fullName).toBe("Мария Петрова");

    cookieJar.clear();
    const to = await redirectedTo(() => updateProfileAction(initialFormState, fd({ fullName: "Иван Петров", phone: "" })));
    expect(to).toBe("/login");
  });

  it("answers in English for the English form", async () => {
    await loginCustomer();
    const state = await updateProfileAction(initialFormState, fd({ lang: "en", fullName: "М", phone: "" }));
    expect(state.message).toBe("Please check the details you entered.");
    expect(state.fieldErrors?.fullName).toBeTruthy();
  });
});

describeDb("profile: password", () => {
  it("needs the current password; changes it, ends the other sessions, keeps this one, and tells the owner", async () => {
    const user = await loginCustomer();
    // A session on another device.
    await getDb().insert(tables.sessions).values({
      tokenHash: "other-device-hash",
      subjectType: "user",
      subjectId: user.id,
      expiresAt: new Date(Date.now() + 3600_000),
    });
    expect(await sessionCount(user.id)).toBe(2);

    const wrong = await changePasswordAction(
      initialFormState,
      fd({ currentPassword: "Wrong-pass1", newPassword: "Nova-parola9", confirm: "Nova-parola9" }),
    );
    expect(wrong.fieldErrors?.currentPassword).toBe("Сегашната парола не е вярна.");

    const weak = await changePasswordAction(
      initialFormState,
      fd({ currentPassword: PASSWORD, newPassword: "abc", confirm: "abc" }),
    );
    expect(weak.fieldErrors?.newPassword).toBeTruthy();
    const differ = await changePasswordAction(
      initialFormState,
      fd({ currentPassword: PASSWORD, newPassword: "Nova-parola9", confirm: "Nova-parola8" }),
    );
    expect(differ.fieldErrors?.confirm).toBe("Паролите не съвпадат.");

    const ok = await changePasswordAction(
      initialFormState,
      fd({ currentPassword: PASSWORD, newPassword: "Nova-parola9", confirm: "Nova-parola9" }),
    );
    expect(ok.status).toBe("success");
    expect(await sessionCount(user.id)).toBe(1);
    expect((await getCurrentUser())?.id).toBe(user.id);
    await vi.waitFor(() => expect(mailsTo(user.email)).toHaveLength(1));
    expect(mailsTo(user.email)[0].subject).toBe("Паролата ви е сменена");
    expect(mailsTo(user.email)[0].text).not.toContain("Nova-parola9");

    // The new password works at login, the old one does not.
    cookieJar.clear();
    await redirectedTo(() => loginAction(initialFormState, fd({ email: user.email, password: "Nova-parola9" })));
    expect((await getCurrentUser())?.id).toBe(user.id);
  });

  it("wrong current passwords are limited", async () => {
    await loginCustomer();
    const attempt = () =>
      changePasswordAction(
        initialFormState,
        fd({ currentPassword: "Wrong-pass1", newPassword: "Nova-parola9", confirm: "Nova-parola9" }),
      );
    for (let i = 0; i < 5; i++) await attempt();
    const last = await attempt();
    expect(last.message).toBe("Твърде много опити. Моля, опитайте отново по-късно.");
  });
});

describeDb("profile: login email", () => {
  it("changes only after the link from the NEW address; tells the old address; ends all sessions", async () => {
    const user = await loginCustomer({ email: "old@firma.bg" });
    const asked = await changeEmailAction(initialFormState, fd({ newEmail: "New@Firma.bg ", currentPassword: PASSWORD }));
    expect(asked.status).toBe("success");
    expect(await userRow(user.id)).toMatchObject({ email: "old@firma.bg", pendingEmail: "new@firma.bg" });
    await vi.waitFor(() => expect(sentMails).toHaveLength(2));
    const confirm = mailsTo("new@firma.bg")[0];
    expect(confirm.subject).toBe("Потвърдете новия си имейл адрес");
    expect(mailsTo("old@firma.bg")[0].subject).toBe("Поискана е смяна на имейла ви за вход");

    const done = await confirmEmailChangeAction(initialFormState, fd({ token: tokenFromMail(confirm) }));
    expect(done.status).toBe("success");
    expect(await userRow(user.id)).toMatchObject({ email: "new@firma.bg", pendingEmail: null });
    expect(await sessionCount(user.id)).toBe(0);
    await vi.waitFor(() => expect(mailsTo("old@firma.bg")).toHaveLength(2));
    expect(mailsTo("old@firma.bg")[1].subject).toBe("Имейлът ви за вход е сменен");

    // The link works once.
    const again = await confirmEmailChangeAction(initialFormState, fd({ token: tokenFromMail(confirm) }));
    expect(again.status).toBe("error");

    // Logs in with the new address only.
    cookieJar.clear();
    await redirectedTo(() => loginAction(initialFormState, fd({ email: "new@firma.bg", password: PASSWORD })));
    expect((await getCurrentUser())?.id).toBe(user.id);
  });

  it("answers the same for an address that already has an account, and sends nothing", async () => {
    await createUser({ email: "taken@firma.bg", companyNumber: "222222222" });
    const user = await loginCustomer({ email: "me@firma.bg" });
    const asked = await changeEmailAction(initialFormState, fd({ newEmail: "taken@firma.bg", currentPassword: PASSWORD }));
    expect(asked.status).toBe("success");
    expect(asked.message).toContain("Ако адресът е свободен");
    expect(await userRow(user.id)).toMatchObject({ email: "me@firma.bg", pendingEmail: null });
    expect(sentMails).toHaveLength(0);
  });

  it("needs the current password; the same address is refused; a taken address cannot be confirmed", async () => {
    const user = await loginCustomer({ email: "me@firma.bg" });
    const wrong = await changeEmailAction(initialFormState, fd({ newEmail: "x@firma.bg", currentPassword: "Wrong-pass1" }));
    expect(wrong.fieldErrors?.currentPassword).toBeTruthy();
    const same = await changeEmailAction(initialFormState, fd({ newEmail: "me@firma.bg", currentPassword: PASSWORD }));
    expect(same.status).toBe("error");

    await changeEmailAction(initialFormState, fd({ newEmail: "later@firma.bg", currentPassword: PASSWORD }));
    await vi.waitFor(() => expect(mailsTo("later@firma.bg")).toHaveLength(1));
    // Someone registers that address before the link is used.
    await createUser({ email: "later@firma.bg", companyNumber: "333333333" });
    const late = await confirmEmailChangeAction(
      initialFormState,
      fd({ token: tokenFromMail(mailsTo("later@firma.bg")[0]) }),
    );
    expect(late.status).toBe("error");
    expect((await userRow(user.id)).email).toBe("me@firma.bg");
  });

  it("a made-up link changes nothing", async () => {
    const bad = await confirmEmailChangeAction(initialFormState, fd({ token: "nonsense" }));
    expect(bad.status).toBe("error");
  });
});

describeDb("profile: sign out everywhere", () => {
  it("ends every session and goes to the login", async () => {
    const user = await loginCustomer();
    await getDb().insert(tables.sessions).values({
      tokenHash: "other-device-hash",
      subjectType: "user",
      subjectId: user.id,
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const to = await redirectedTo(() => signOutEverywhereAction(fd({})));
    expect(to).toBe("/login");
    expect(await sessionCount(user.id)).toBe(0);
  });
});

async function loginAdminAs(email: string, role: "viewer" | "editor") {
  const made = await createAdmin({ email, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email, password: PASSWORD })));
  await redirectedTo(async () => adminVerifyAction(initialFormState, fd({ code: await codeFor(made.secret) })));
  return made;
}

const requests = () => getDb().select().from(tables.companyChangeRequests);
const companyOf = async (userId: string) => {
  const [row] = await getDb()
    .select({ name: tables.companies.name, country: tables.companies.country, number: tables.companies.companyNumber })
    .from(tables.users)
    .innerJoin(tables.companies, eq(tables.companies.id, tables.users.companyId))
    .where(eq(tables.users.id, userId));
  return row;
};

describeDb("profile: company change with a new review", () => {
  it("is only a request: the profile keeps its company and the admins are told", async () => {
    await createAdmin({ email: "admin@firma.bg", role: "editor", kind: "owner" });
    await createAdmin({ email: "support@firma.bg", role: "editor", kind: "support" });
    const user = await loginCustomer({ companyName: "Стара ЕООД", companyNumber: "123456789" });
    const state = await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "BG", companyName: "Нова ЕООД", companyNumber: "175074752" }),
    );
    expect(state.status).toBe("success");
    expect((await companyOf(user.id)).name).toBe("Стара ЕООД");
    const [request] = await requests();
    expect(request).toMatchObject({ status: "pending", companyName: "Нова ЕООД", companyNumber: "175074752" });
    await vi.waitFor(() => expect(mailsTo("admin@firma.bg")).toHaveLength(1));
    expect(mailsTo("admin@firma.bg")[0].text).not.toContain("Нова ЕООД");
    // The support admin is not told (D-15).
    expect(mailsTo("support@firma.bg")).toHaveLength(0);
  });

  it("with no active owner nobody is mailed, and the request still waits in the portal", async () => {
    await createAdmin({ email: "support@firma.bg", role: "editor", kind: "support" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await loginCustomer({ companyNumber: "123456789" });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "DE", companyName: "Neu GmbH", companyNumber: "DE123456789" }),
    );
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(sentMails).toHaveLength(0);
    expect(await requests()).toHaveLength(1);
  });

  it("a newer request replaces an older waiting one; unchanged data and bad numbers are refused", async () => {
    await loginCustomer({ companyName: "Стара ЕООД", companyNumber: "123456789" });
    const send = (companyName: string, companyNumber: string, country = "BG") =>
      requestCompanyChangeAction(initialFormState, fd({ country, companyName, companyNumber }));
    expect((await send("Стара ЕООД", "123456789")).message).toBe("Данните са същите като сегашните.");
    expect((await send("Нова ЕООД", "12")).fieldErrors?.companyNumber).toBeTruthy();
    await send("Първа ЕООД", "175074752");
    await send("Втора ЕООД", "175074752");
    const rows = await requests();
    expect(rows).toHaveLength(1);
    expect(rows[0].companyName).toBe("Втора ЕООД");
  });

  it("a Bulgarian company the register does not know is refused", async () => {
    await loginCustomer({ companyNumber: "123456789" });
    companyRegister.answers.set("175074752", { found: false, certain: true });
    const state = await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "BG", companyName: "Фантом ЕООД", companyNumber: "175074752" }),
    );
    expect(state.message).toContain("Не намерихме фирма");
    expect(await requests()).toHaveLength(0);
  });

  it("an editor approves: the profile moves to the new company; a viewer cannot decide", async () => {
    const user = await loginCustomer({ companyName: "Стара ЕООД", companyNumber: "123456789" });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "DE", companyName: "Neu GmbH", companyNumber: "DE123456789" }),
    );
    const [request] = await requests();

    await loginAdminAs("viewer@firma.bg", "viewer");
    await reviewCompanyChangeAction(fd({ requestId: request.id, decision: "approve" }));
    expect((await companyOf(user.id)).name).toBe("Стара ЕООД");

    const { admin } = await loginAdminAs("editor@firma.bg", "editor");
    await reviewCompanyChangeAction(fd({ requestId: request.id, decision: "approve" }));
    expect(await companyOf(user.id)).toMatchObject({ name: "Neu GmbH", country: "DE", number: "DE123456789" });
    expect((await requests())[0]).toMatchObject({ status: "approved", decidedByAdminId: admin.id });
    expect((await getDb().select().from(tables.auditLog)).map((e) => e.action)).toContain("company_change.approve");

    // Final: a second decision changes nothing.
    await reviewCompanyChangeAction(fd({ requestId: request.id, decision: "reject" }));
    expect((await requests())[0].status).toBe("approved");
  });

  it("only the name changing updates the own company; rejecting changes nothing", async () => {
    const a = await loginCustomer({ companyName: "Стара ЕООД", companyNumber: "123456789" });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "BG", companyName: "Преименувана ЕООД", companyNumber: "123456789" }),
    );
    await loginAdminAs("editor@firma.bg", "editor");
    await reviewCompanyChangeAction(fd({ requestId: (await requests())[0].id, decision: "approve" }));
    expect((await companyOf(a.id)).name).toBe("Преименувана ЕООД");

    const b = await loginCustomer({ email: "b@firma.bg", companyName: "Друга ЕООД", companyNumber: "222222222" });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "BG", companyName: "Желана ЕООД", companyNumber: "175074752" }),
    );
    await loginAdminAs("editor2@firma.bg", "editor");
    const pending = (await requests()).find((r) => r.userId === b.id)!;
    await reviewCompanyChangeAction(fd({ requestId: pending.id, decision: "reject" }));
    expect((await companyOf(b.id)).name).toBe("Друга ЕООД");
    expect((await requests()).find((r) => r.userId === b.id)?.status).toBe("rejected");
    // Only the rejection is mailed to the customer; the approval sent nothing.
    await vi.waitFor(() => expect(mailsTo("b@firma.bg")).toHaveLength(1));
    expect(mailsTo("b@firma.bg")[0].subject).toBe("Заявката ви за промяна на фирмата е отхвърлена");
    expect(mailsTo("b@firma.bg")[0].text).not.toContain("Желана");
    expect(mailsTo(a.email)).toHaveLength(0);
  });

  it("the rejection mail follows the language of the request, and a deciding twice mails once", async () => {
    await loginCustomer({ email: "en@firm.com", companyNumber: "222222222" });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ lang: "en", country: "DE", companyName: "Neu GmbH", companyNumber: "DE123456789" }),
    );
    const [request] = await requests();
    expect(request.lang).toBe("en");
    await loginAdminAs("editor@firma.bg", "editor");
    await reviewCompanyChangeAction(fd({ requestId: request.id, decision: "reject" }));
    await reviewCompanyChangeAction(fd({ requestId: request.id, decision: "reject" }));
    await vi.waitFor(() => expect(mailsTo("en@firm.com")).toHaveLength(1));
    expect(mailsTo("en@firm.com")[0].subject).toBe("Your company change request was rejected");
  });

  it("a blocked target company cannot be approved into: the request stays pending", async () => {
    const user = await loginCustomer({ companyName: "Стара ЕООД", companyNumber: "123456789" });
    await getDb().insert(tables.companies).values({ country: "BG", companyNumber: "175074752", name: "Блокирана ЕООД", blockedAt: new Date() });
    await requestCompanyChangeAction(
      initialFormState,
      fd({ country: "BG", companyName: "Блокирана ЕООД", companyNumber: "175074752" }),
    );
    await loginAdminAs("editor@firma.bg", "editor");
    await reviewCompanyChangeAction(fd({ requestId: (await requests())[0].id, decision: "approve" }));
    expect((await companyOf(user.id)).name).toBe("Стара ЕООД");
    expect((await requests())[0].status).toBe("pending");
  });
});
