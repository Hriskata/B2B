"use server";

import { redirect } from "next/navigation";
import { loginCustomer } from "@/lib/auth/customer";
import { loginNeedsCaptcha } from "@/lib/auth/login-captcha";
import { destroySession } from "@/lib/auth/session";
import { verifyCaptchaFromForm } from "@/lib/captcha";
import { getClientIp } from "@/lib/client-ip";
import { localizeState, readLang } from "@/i18n/forms";
import { localePath } from "@/i18n";
import { failure, MESSAGES, type FormState } from "@/lib/form-state";
import { emailSchema, field } from "@/lib/validation";

const LOGIN_FAILED = "Невалиден имейл или парола.";

export async function loginAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  return localizeState(lang, await loginInLanguage(prev, formData, lang));
}

async function loginInLanguage(prev: FormState, formData: FormData, lang: "bg" | "en"): Promise<FormState> {
  const rawEmail = field(formData, "email");
  const password = field(formData, "password");
  const values = { email: rawEmail };

  const email = emailSchema.safeParse(rawEmail);
  if (!email.success || password.length === 0 || password.length > 128) {
    return failure(prev, LOGIN_FAILED, { values, needsCaptcha: prev.needsCaptcha });
  }

  const ip = await getClientIp();
  if ((await loginNeedsCaptcha("user", email.data, ip)) && !(await verifyCaptchaFromForm(formData, ip))) {
    return failure(prev, MESSAGES.captchaLogin, { values, needsCaptcha: true });
  }

  const result = await loginCustomer(email.data, password, ip);
  switch (result) {
    case "ok":
      redirect(localePath(lang, "/account"));
    case "unverified":
      return failure(
        prev,
        "Профилът ви още не е потвърден. Отворете връзката от имейла за потвърждение.",
        { values },
      );
    case "pending_review":
      return failure(
        prev,
        "Профилът ви чака одобрение от нашия екип. Ще можете да влезете след одобрението.",
        { values },
      );
    case "rejected":
      return failure(prev, "Регистрацията ви не е одобрена. Свържете се с нас.", { values });
    case "blocked":
      return failure(prev, "Профилът е блокиран. Свържете се с нас.", { values });
    case "rate_limited":
      return failure(prev, MESSAGES.rateLimited, { values });
    default:
      return failure(prev, LOGIN_FAILED, {
        values,
        needsCaptcha: await loginNeedsCaptcha("user", email.data, ip),
      });
  }
}

export async function logoutAction(formData?: FormData): Promise<void> {
  await destroySession("user");
  redirect(localePath(formData ? readLang(formData) : "bg", "/"));
}
