import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { forgotPasswordAction } from "@/app/(bg)/(auth)/forgot-password/actions";
import { loginAction } from "@/app/(bg)/(auth)/login/actions";
import { registerAction } from "@/app/(bg)/(auth)/register/actions";
import { verifyEmailAction } from "@/app/(bg)/(auth)/verify-email/actions";
import { countRegistrations, listRegistrations, registrationDeciders, REVIEW_NOTICE_COOKIE } from "@/lib/admin/registrations";
import { getCurrentAdmin, getCurrentUser } from "@/lib/auth/current";
import { initialFormState } from "@/lib/form-state";
import { codeFor, createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { mailControl, sentMails, tokenFromMail } from "@/test/mail-capture";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { reviewRegistrationAction, setUserBlockedAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAdminAs(email: string, role: "viewer" | "editor") {
  const made = await createAdmin({ email, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email, password: PASSWORD })));
  await redirectedTo(async () =>
    adminVerifyAction(initialFormState, fd({ code: await codeFor(made.secret) })),
  );
  expect(await getCurrentAdmin("full")).not.toBeNull();
}

const pendingUser = () =>
  createUser({ status: "pending_review", country: "DE", companyNumber: "DE123456789" });

const userRow = async () => (await getDb().select().from(tables.users))[0];
const auditRows = () => getDb().select().from(tables.auditLog);
// The notice the admin gets after the decision (from the short-lived cookie),
// or where the action sent them instead (e.g. /admin/login), or null.
async function review(userId: string, decision: string) {
  cookieJar.delete(REVIEW_NOTICE_COOKIE);
  const to = await redirectedTo(() => reviewRegistrationAction(fd({ userId, decision })));
  if (to !== "/admin/registrations") return to;
  return cookieJar.get(REVIEW_NOTICE_COOKIE)?.value ?? null;
}

async function customerLogin() {
  cookieJar.clear();
  let message = "";
  const to = await redirectedTo(async () => {
    message =
      (await loginAction(initialFormState, fd({ email: "client@firma.bg", password: PASSWORD })))
        .message ?? "";
  });
  return { to, message };
}

describeDb("registration waiting for review", () => {
  it("tells only the active owners by email once the customer confirms the email (not support admins)", async () => {
    await createAdmin({ email: "a1@firma.bg", kind: "owner" });
    await createAdmin({ email: "a2@firma.bg", kind: "owner", role: "viewer" });
    await createAdmin({ email: "support@firma.bg", kind: "support" });
    await createAdmin({ email: "invited@firma.bg", kind: "owner", passwordMustChange: true });
    await createAdmin({ email: "blocked@firma.bg", kind: "owner", status: "blocked" });
    await registerAction(
      initialFormState,
      fd({
        fullName: "Hans Muster",
        email: "client@firma.de",
        password: PASSWORD,
        passwordConfirm: PASSWORD,
        country: "DE",
        companyName: "Muster GmbH",
        companyNumber: "123456789",
        "cf-turnstile-response": "ok",
      }),
    );
    const token = tokenFromMail(sentMails[0]);
    sentMails.length = 0;

    await redirectedTo(() => verifyEmailAction(initialFormState, fd({ token })));

    expect(sentMails.map((m) => m.to).sort()).toEqual(["a1@firma.bg", "a2@firma.bg"]);
    expect(sentMails[0].subject).toBe("Нова регистрация чака преглед");
    expect(sentMails[0].text).toContain("Германия");
    // Text typed by the customer stays out of mail from our own sender.
    expect(sentMails[0].text).not.toContain("Muster GmbH");
    expect(sentMails[0].text).not.toContain("client@firma.de");
    expect(sentMails[0].text).toContain("/admin/registrations");
  });

  it("a Bulgarian registration does not go to review and nobody is told", async () => {
    await createAdmin();
    await registerAction(
      initialFormState,
      fd({
        fullName: "Иван Петров",
        email: "client@firma.bg",
        password: PASSWORD,
        passwordConfirm: PASSWORD,
        country: "BG",
        companyName: "Тест ЕООД",
        companyNumber: "123456789",
        "cf-turnstile-response": "ok",
      }),
    );
    const token = tokenFromMail(sentMails[0]);
    sentMails.length = 0;

    await redirectedTo(() => verifyEmailAction(initialFormState, fd({ token })));

    expect((await userRow()).status).toBe("active");
    expect(sentMails).toHaveLength(0);
  });

  it("can reset the password while waiting, and stays waiting", async () => {
    await pendingUser();
    await forgotPasswordAction(
      initialFormState,
      fd({ email: "client@firma.bg", "cf-turnstile-response": "ok" }),
    );

    expect(sentMails).toHaveLength(1);
    expect(sentMails[0].text).toMatch(/reset-password\?token=/);
    expect((await userRow()).status).toBe("pending_review");
  });
});

describeDb("manual review: who may decide", () => {
  it("a viewer cannot approve or reject (nothing changes, nobody is told)", async () => {
    const user = await pendingUser();
    await loginAdminAs("viewer@firma.bg", "viewer");
    sentMails.length = 0;

    await review(user.id, "approve");
    await review(user.id, "reject");

    expect((await userRow()).status).toBe("pending_review");
    expect(sentMails).toHaveLength(0);
    expect(await auditRows()).toHaveLength(0);
  });

  it("a customer session cannot use the action", async () => {
    const user = await pendingUser();
    await createUser({ email: "other@firma.bg", companyNumber: "987654321" });
    cookieJar.clear();
    await redirectedTo(() =>
      loginAction(initialFormState, fd({ email: "other@firma.bg", password: PASSWORD })),
    );

    expect(await review(user.id, "approve")).toBe("/admin/login");

    expect((await userRow()).status).toBe("pending_review");
    expect(await auditRows()).toHaveLength(0);
  });

  it("without any session the action changes nothing", async () => {
    const user = await pendingUser();
    cookieJar.clear();
    sentMails.length = 0;

    expect(await review(user.id, "approve")).toBe("/admin/login");

    expect((await userRow()).status).toBe("pending_review");
    expect(sentMails).toHaveLength(0);
    expect(await auditRows()).toHaveLength(0);
  });
});

describeDb("manual review: decisions", () => {
  it("approving gives access, tells the customer and writes the journal", async () => {
    const user = await pendingUser();
    await loginAdminAs("editor@firma.bg", "editor");
    sentMails.length = 0;

    expect(await review(user.id, "approve")).toBe("approve");

    const row = await userRow();
    expect(row.status).toBe("active");
    expect(row.approvedAt).not.toBeNull();
    expect(sentMails.map((m) => [m.to, m.subject])).toEqual([
      ["client@firma.bg", "Регистрацията ви е одобрена"],
    ]);
    const [entry] = await auditRows();
    expect(entry).toMatchObject({ action: "registration.approve", targetId: user.id });
    expect(entry.details).toMatchObject({ email: "client@firma.bg", companyNumber: "DE123456789" });

    const { to } = await customerLogin();
    expect(to).toBe("/account");
    expect((await getCurrentUser())?.email).toBe("client@firma.bg");
  });

  it("rejecting keeps the customer out, tells them and writes the journal", async () => {
    const user = await pendingUser();
    await loginAdminAs("editor@firma.bg", "editor");
    sentMails.length = 0;

    expect(await review(user.id, "reject")).toBe("reject");

    const row = await userRow();
    expect(row.status).toBe("rejected");
    expect(row.rejectedAt).not.toBeNull();
    expect(sentMails.map((m) => [m.to, m.subject])).toEqual([
      ["client@firma.bg", "Регистрацията ви не е одобрена"],
    ]);
    expect((await auditRows())[0].action).toBe("registration.reject");

    const { to, message } = await customerLogin();
    expect(to).toBeNull();
    expect(message).toMatch(/не е одобрена/);
    expect(cookieJar.has("odffiber_session")).toBe(false);
  });

  it("decides only once, and only for a registration that waits", async () => {
    const user = await pendingUser();
    const active = await createUser({ email: "active@firma.bg", companyNumber: "987654321" });
    await loginAdminAs("editor@firma.bg", "editor");
    await review(user.id, "approve");
    sentMails.length = 0;

    // Already decided: the admin is told the earlier decision stands.
    expect(await review(user.id, "reject")).toBe("already-decided");
    await review(active.id, "reject"); // never waited
    await review("not-a-uuid", "approve");
    expect(await review(user.id, "maybe")).toBeNull();

    expect((await userRow()).status).toBe("active");
    const activeRow = (
      await getDb().select().from(tables.users).where(eq(tables.users.id, active.id))
    )[0];
    expect(activeRow.status).toBe("active");
    expect(sentMails).toHaveLength(0);
    expect(await auditRows()).toHaveLength(1);
  });

  it("tells the admin when the mail to the customer did not go out (the decision stands)", async () => {
    const user = await pendingUser();
    await loginAdminAs("editor@firma.bg", "editor");
    mailControl.fail = true;

    expect(await review(user.id, "approve")).toBe("approve-mail-failed");
    expect((await userRow()).status).toBe("active");
  });

  it("two decisions at the same time: exactly one wins, one journal entry, one mail", async () => {
    const user = await pendingUser();
    await loginAdminAs("editor@firma.bg", "editor");
    sentMails.length = 0;

    const results = await Promise.all([review(user.id, "approve"), review(user.id, "reject")]);

    expect(results.filter((r) => r?.endsWith("already-decided"))).toHaveLength(1);
    expect(await auditRows()).toHaveLength(1);
    expect(sentMails).toHaveLength(1);
    expect(["active", "rejected"]).toContain((await userRow()).status);
  });

  it("lists a waiting profile of a blocked company with the block shown", async () => {
    const user = await pendingUser();
    await getDb().update(tables.companies).set({ blockedAt: new Date() });
    const [entry] = await listRegistrations();
    expect(entry).toMatchObject({ userId: user.id });
    expect(entry.companyBlockedAt).not.toBeNull();
  });

  it("unblocking returns to the reviewed state, not back to waiting", async () => {
    const user = await pendingUser();
    await loginAdminAs("editor@firma.bg", "editor");
    await review(user.id, "approve");
    await setUserBlockedAction(fd({ userId: user.id, blocked: "true" }));
    await setUserBlockedAction(fd({ userId: user.id, blocked: "false" }));
    expect((await userRow()).status).toBe("active");

    await getDb()
      .update(tables.users)
      .set({ status: "rejected", approvedAt: null, rejectedAt: new Date() })
      .where(eq(tables.users.id, user.id));
    await setUserBlockedAction(fd({ userId: user.id, blocked: "true" }));
    await setUserBlockedAction(fd({ userId: user.id, blocked: "false" }));
    expect((await userRow()).status).toBe("rejected");
  });

  it("a rejected customer who registers again gets the same answer and no mail", async () => {
    await createUser({ status: "rejected", country: "DE", companyNumber: "DE123456789" });
    const state = await registerAction(
      initialFormState,
      fd({
        fullName: "Hans Muster",
        email: "client@firma.bg",
        password: PASSWORD,
        passwordConfirm: PASSWORD,
        country: "DE",
        companyName: "Muster GmbH",
        companyNumber: "123456789",
        "cf-turnstile-response": "ok",
      }),
    );
    expect(state.status).toBe("success");
    expect(sentMails).toHaveLength(0);
  });
});

describeDb("sections of the registrations page", () => {
  it("puts each profile in the section of its state", async () => {
    await createUser({ email: "wait@firma.de", status: "pending_review", country: "DE", companyNumber: "DE111111111" });
    await createUser({ email: "ok@firma.bg", status: "active", companyNumber: "111111111" });
    await createUser({ email: "no@firma.de", status: "rejected", country: "DE", companyNumber: "DE222222222" });
    await createUser({ email: "new@firma.bg", status: "unverified", companyNumber: "222222222" });

    expect(await countRegistrations()).toEqual({ waiting: 1, approved: 1, rejected: 1 });
    for (const [group, email] of [["waiting", "wait@firma.de"], ["approved", "ok@firma.bg"], ["rejected", "no@firma.de"]] as const) {
      expect((await listRegistrations(group)).map((r) => r.email)).toEqual([email]);
    }
  });
});

describeDb("reversing a decision", () => {
  const move = (userId: string, decision: string, from: string) =>
    redirectedTo(() => reviewRegistrationAction(fd({ userId, decision, from })));

  it("moves approved to rejected and back, ends the sessions, and ignores a stale page", async () => {
    await createUser({ status: "active" });
    const { id } = await userRow();
    await customerLogin();
    await loginAdminAs("ed@firma.bg", "editor");

    expect(await move(id, "reject", "approved")).toBe("/admin/registrations?status=approved");
    expect(await userRow()).toMatchObject({ status: "rejected", approvedAt: null });
    expect((await getDb().select().from(tables.sessions)).filter((r) => r.subjectType === "user")).toHaveLength(0);

    // A page that still shows the profile as waiting changes nothing.
    await review(id, "approve");
    expect((await userRow()).status).toBe("rejected");

    await move(id, "approve", "rejected");
    expect((await registrationDeciders([id])).get(id)).toBe("ed@firma.bg");
    expect(await userRow()).toMatchObject({ status: "active", rejectedAt: null });
    expect((await auditRows()).filter((r) => r.action.startsWith("registration."))).toHaveLength(2);
  });

  it("does not move a blocked profile", async () => {
    await createUser({ status: "blocked" });
    const { id } = await userRow();
    await loginAdminAs("ed@firma.bg", "editor");
    await move(id, "reject", "approved");
    expect((await userRow()).status).toBe("blocked");
  });
});
