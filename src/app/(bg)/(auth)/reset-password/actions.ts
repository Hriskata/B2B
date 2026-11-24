"use server";

import { redirect } from "next/navigation";
import { emailForCustomerResetToken, resetCustomerPassword } from "@/lib/auth/customer";
import { localizeState, readLang } from "@/i18n/forms";
import { localePath } from "@/i18n";
import { failure, MESSAGES, type FormState } from "@/lib/form-state";
import { validatePassword } from "@/lib/password";
import { getClientIp } from "@/lib/client-ip";
import { hit, LIMITS } from "@/lib/rate-limit";
import { field } from "@/lib/validation";

export async function resetPasswordAction(
  prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const lang = readLang(formData);
  return localizeState(lang, await resetPassword(prev, formData, lang));
}

async function resetPassword(prev: FormState, formData: FormData, lang: "bg" | "en"): Promise<FormState> {
  const token = field(formData, "token");
  const password = field(formData, "password");
  const confirm = field(formData, "confirm");

  if (!(await hit(`reset-submit:user:ip:${await getClientIp()}`, LIMITS.resetSubmitPerIp))) {
    return failure(prev, MESSAGES.rateLimited);
  }

  // Check the password first: a weak one must not use up the one-time link.
  const email = await emailForCustomerResetToken(token);
  const check = validatePassword(password, email ? { email } : undefined);
  if (!check.ok) {
    return failure(prev, MESSAGES.invalidInput, { fieldErrors: { password: check.message } });
  }
  if (password !== confirm) {
    return failure(prev, MESSAGES.invalidInput, {
      fieldErrors: { confirm: "Паролите не съвпадат." },
    });
  }

  if (!(await resetCustomerPassword(token, password))) {
    return failure(prev, "Връзката е невалидна или е изтекла. Поискайте нова.");
  }
  redirect(`${localePath(lang, "/login")}?notice=password-reset`);
}
