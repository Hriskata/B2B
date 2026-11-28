import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { initialFormState } from "@/lib/form-state";
import { sentMails, tokenFromMail } from "@/test/mail-capture";
import { createUser, fd, PASSWORD } from "@/test/factories";
import { redirectedTo } from "@/test/next-mocks";
import { forgotPasswordAction } from "./forgot-password/actions";
import { loginAction } from "./login/actions";
import { checkRegisterStepOneAction, registerAction } from "./register/actions";
import { resetPasswordAction } from "./reset-password/actions";
import { verifyEmailAction } from "./verify-email/actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);
const CYRILLIC = /[Ѐ-ӿ]/;

// The English pages send lang=en with the form. What comes back (messages,
// field errors, redirects, emails) must be English; Bulgarian stays as it was.
function noBulgarian(value: unknown) {
  expect(CYRILLIC.test(JSON.stringify(value))).toBe(false);
}

async function loginState(fields: Record<string, string>) {
  let state;
  const to = await redirectedTo(async () => {
    state = await loginAction(initialFormState, fd(fields));
  });
  return { to, state: state as unknown as Awaited<ReturnType<typeof loginAction>> | undefined };
}

const registration = (overrides: Record<string, string> = {}) =>
  fd({
    lang: "en",
    fullName: "John Smith",
    email: "client@example.com",
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    country: "DE",
    companyName: "Test GmbH",
    companyNumber: "DE123456789",
    "cf-turnstile-response": "ok",
    ...overrides,
  });

describeDb("English login", () => {
  it("answers in English and keeps the language after a good login", async () => {
    await createUser({ email: "user@example.com" });
    const bad = await loginState({ lang: "en", email: "user@example.com", password: "wrong-Password1" });
    expect(bad.state?.message).toBe("Invalid email or password.");

    const good = await loginState({ lang: "en", email: "user@example.com", password: PASSWORD });
    expect(good.to).toBe("/en/account");

    const bg = await loginState({ email: "user@example.com", password: PASSWORD });
    expect(bg.to).toBe("/account");
  });

  it("an invalid email is told in English", async () => {
    const result = await loginState({ lang: "en", email: "nope", password: "x" });
    expect(result.state?.message).toBe("Invalid email or password.");
  });
});

describeDb("English registration", () => {
  it("step 1 errors are in English", async () => {
    const state = await checkRegisterStepOneAction(
      initialFormState,
      fd({ lang: "en", fullName: "J", email: "bad", password: "short", passwordConfirm: "x" }),
    );
    expect(state.status).toBe("error");
    noBulgarian(state);
    expect(state.message).toBe("Please check the data you entered.");
  });

  it("company number errors are in English", async () => {
    const state = await registerAction(initialFormState, registration({ companyNumber: "12" }));
    expect(state.status).toBe("error");
    noBulgarian(state);
    expect(state.fieldErrors?.companyNumber).toMatch(/^Invalid format\./);
  });

  it("registers, answers in English and sends the confirmation email in English", async () => {
    const state = await registerAction(initialFormState, registration());
    expect(state.status).toBe("success");
    noBulgarian(state);
    expect(state.message).toMatch(/confirmation link/);
    const mail = sentMails.find((m) => m.to === "client@example.com")!;
    expect(mail.subject).toBe("Confirm your email address");
    noBulgarian(mail);
    expect(mail.text).toContain("/en/verify-email?token=");
    expect((await getDb().select().from(tables.users)).length).toBe(1);
  });

  it("the confirmation link of an English registration leads to the English pages", async () => {
    await registerAction(initialFormState, registration());
    const token = tokenFromMail(sentMails.find((m) => m.to === "client@example.com")!);
    const to = await redirectedTo(() => verifyEmailAction(initialFormState, fd({ lang: "en", token })));
    // A foreign company waits for review.
    expect(to).toBe("/en/pending-approval");
  });

  it("a Bulgarian registration is unchanged (Bulgarian answer and email)", async () => {
    const state = await registerAction(
      initialFormState,
      registration({ lang: "bg", country: "BG", companyNumber: "123456789", email: "bg@firma.bg" }),
    );
    expect(state.message).toMatch(/Ако данните са верни/);
    const mail = sentMails.find((m) => m.to === "bg@firma.bg")!;
    expect(mail.subject).toBe("Потвърдете имейл адреса си");
    expect(mail.text).toContain("/verify-email?token=");
    expect(mail.text).not.toContain("/en/");
  });
});

describeDb("English password reset", () => {
  it("sends the link in English, answers in English and redirects to the English login", async () => {
    await createUser({ email: "user@example.com" });
    const state = await forgotPasswordAction(initialFormState, fd({ lang: "en", email: "user@example.com", "cf-turnstile-response": "ok" }));
    expect(state.status).toBe("success");
    noBulgarian(state);
    const mail = sentMails.find((m) => m.to === "user@example.com")!;
    expect(mail.subject).toBe("Reset your password");
    expect(mail.text).toContain("/en/reset-password?token=");
    noBulgarian(mail);

    const token = tokenFromMail(mail);
    const weak = await resetPasswordAction(initialFormState, fd({ lang: "en", token, password: "short", confirm: "short" }));
    noBulgarian(weak);
    const to = await redirectedTo(() =>
      resetPasswordAction(initialFormState, fd({ lang: "en", token, password: "New-Password-9x", confirm: "New-Password-9x" })),
    );
    expect(to).toBe("/en/login?notice=password-reset");
  });

  it("an invalid email gives the same English answer shape", async () => {
    const state = await forgotPasswordAction(initialFormState, fd({ lang: "en", email: "nope" }));
    noBulgarian(state);
    expect(state.fieldErrors?.email).toBe("Invalid email address.");
  });
});

describeDb("English answers do not reveal whether an email has an account", () => {
  const same = (a: { nonce?: number }, b: { nonce?: number }) => {
    const x = { ...a, nonce: undefined };
    const y = { ...b, nonce: undefined };
    expect(x).toEqual(y);
  };

  it("registering a known and a new email gives the same English answer", async () => {
    const first = await registerAction(initialFormState, registration());
    const second = await registerAction(initialFormState, registration({ email: "second@example.com" }));
    const again = await registerAction(initialFormState, registration());
    same(first, second);
    same(first, again);
  });

  it("an existing account gets the English 'already registered' email", async () => {
    await createUser({ email: "user@example.com" });
    await registerAction(initialFormState, registration({ email: "user@example.com" }));
    const mail = sentMails.find((m) => m.to === "user@example.com")!;
    expect(mail.subject).toBe("A registration attempt with your email");
    noBulgarian(mail);
    expect(mail.text).toContain("/en/login");
  });

  it("forgot password for a known and an unknown email gives the same English answer", async () => {
    await createUser({ email: "user@example.com" });
    const known = await forgotPasswordAction(initialFormState, fd({ lang: "en", email: "user@example.com", "cf-turnstile-response": "ok" }));
    const unknown = await forgotPasswordAction(initialFormState, fd({ lang: "en", email: "nobody@example.com", "cf-turnstile-response": "ok" }));
    same(known, unknown);
  });
});
