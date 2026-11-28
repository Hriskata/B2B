"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getAccountText } from "@/i18n/account";
import { localizeState, readLang } from "@/i18n/forms";
import { localePath, type Lang } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/current";
import { destroySession } from "@/lib/auth/session";
import {
  cancelEmailChange,
  changeOwnPassword,
  confirmEmailChange,
  requestCompanyChange,
  requestEmailChange,
  signOutEverywhere,
  updateOwnProfile,
} from "@/lib/customer-account";
import { companyNameSchema, emailSchema, field, firstErrors, fullNameSchema } from "@/lib/validation";
import { failure, success, type FormState } from "@/lib/form-state";
import { isCountryCode, parseCompanyNumber } from "@/lib/company-number";
import { validatePassword } from "@/lib/password";
import { z } from "zod";

// Actions of the customer's own settings page, once for both languages (the
// form sends its language). The signed-in customer is read from the session
// on the server; nothing in the form says WHOSE profile it is. The messages
// of these actions are already in the form's language (src/i18n/account.ts);
// the shared validators' messages go through localizeState.

async function requireUser(lang: Lang) {
  const user = await getCurrentUser();
  if (!user) redirect(localePath(lang, "/login"));
  return user;
}

// Digits with the usual separators, optionally a leading +; at least 6 digits.
const phoneSchema = z
  .string()
  .trim()
  .max(30, "Телефонът е твърде дълъг.")
  .refine(
    (v) => v === "" || (/^\+?[\d\s()\-./]+$/.test(v) && (v.match(/\d/g)?.length ?? 0) >= 6),
    "Въведете телефон (цифри, по желание с + в началото).",
  );

export async function updateProfileAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const t = getAccountText(lang).settings;
  const user = await requireUser(lang);
  const values = { fullName: field(formData, "fullName"), phone: field(formData, "phone") };
  const name = fullNameSchema.safeParse(values.fullName);
  const phone = phoneSchema.safeParse(values.phone);
  if (!name.success || !phone.success) {
    const fieldErrors = {
      ...(name.success ? {} : firstErrors(name.error)),
      ...(phone.success ? {} : { phone: phone.error.issues[0].message }),
    };
    return localizeState(lang, failure(prev, t.invalid, { values, fieldErrors: nameKey(fieldErrors) }));
  }
  const result = await updateOwnProfile(user.id, {
    fullName: name.data,
    phone: phone.data === "" ? null : phone.data,
  });
  if (result === "rate_limited") return failure(prev, t.rateLimited, { values });
  refresh();
  return success(prev, t.profileSaved);
}

// firstErrors() keys a single-value schema as "form"; show it on the field.
function nameKey(errors: Record<string, string>): Record<string, string> {
  const { form, ...rest } = errors;
  return form ? { fullName: form, ...rest } : rest;
}

export async function changePasswordAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const t = getAccountText(lang).settings;
  const user = await requireUser(lang);
  const current = field(formData, "currentPassword");
  const next = field(formData, "newPassword");
  const confirm = field(formData, "confirm");

  const check = validatePassword(next, { email: user.email });
  if (!check.ok) {
    return localizeState(lang, failure(prev, t.invalid, { fieldErrors: { newPassword: check.message } }));
  }
  if (next !== confirm) {
    return failure(prev, t.invalid, { fieldErrors: { confirm: t.passwordsDiffer } });
  }
  if (current.length === 0 || current.length > 128) {
    return failure(prev, t.invalid, { fieldErrors: { currentPassword: t.wrongPassword } });
  }
  const result = await changeOwnPassword(user.id, current, next, lang);
  if (result === "rate_limited") return failure(prev, t.rateLimited);
  if (result === "wrong_password") {
    return failure(prev, t.invalid, { fieldErrors: { currentPassword: t.wrongPassword } });
  }
  return success(prev, t.passwordChanged);
}

export async function changeEmailAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const t = getAccountText(lang).settings;
  const user = await requireUser(lang);
  const values = { newEmail: field(formData, "newEmail") };
  const email = emailSchema.safeParse(values.newEmail);
  if (!email.success) {
    return localizeState(lang, failure(prev, t.invalid, { values, fieldErrors: { newEmail: email.error.issues[0].message } }));
  }
  const password = field(formData, "currentPassword");
  if (password.length === 0 || password.length > 128) {
    return failure(prev, t.invalid, { values, fieldErrors: { currentPassword: t.wrongPassword } });
  }
  const result = await requestEmailChange(user.id, email.data, password, lang);
  if (result === "rate_limited") return failure(prev, t.rateLimited, { values });
  if (result === "wrong_password") {
    return failure(prev, t.invalid, { values, fieldErrors: { currentPassword: t.wrongPassword } });
  }
  if (result === "same") return failure(prev, t.emailSame, { values });
  refresh();
  return success(prev, t.emailRequested);
}

export async function cancelEmailChangeAction(formData: FormData): Promise<void> {
  const lang = readLang(formData);
  const user = await requireUser(lang);
  await cancelEmailChange(user.id);
  refresh();
}

export async function requestCompanyChangeAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const t = getAccountText(lang).settings;
  const user = await requireUser(lang);
  const country = field(formData, "country");
  const values = { country, companyName: field(formData, "companyName"), companyNumber: field(formData, "companyNumber") };
  const fieldErrors: Record<string, string> = {};
  const name = companyNameSchema.safeParse(values.companyName);
  if (!name.success) fieldErrors.companyName = name.error.issues[0].message;
  let storedNumber = "";
  if (!isCountryCode(country)) {
    fieldErrors.country = t.chooseCountry;
  } else {
    const number = parseCompanyNumber(country, values.companyNumber, lang);
    if (number.ok) storedNumber = number.value;
    else fieldErrors.companyNumber = number.message;
  }
  if (Object.keys(fieldErrors).length > 0 || !name.success) {
    return localizeState(lang, failure(prev, t.invalid, { values, fieldErrors }));
  }
  const result = await requestCompanyChange(user, {
    country,
    companyName: name.data,
    companyNumber: storedNumber,
  }, lang);
  if (result === "rate_limited") return failure(prev, t.rateLimited, { values });
  if (result === "no_change") return failure(prev, t.companyNoChange, { values });
  if (result === "company_not_found") return failure(prev, t.companyNotFound, { values });
  refresh();
  return success(prev, t.companyRequested);
}

export async function signOutEverywhereAction(formData: FormData): Promise<void> {
  const lang = readLang(formData);
  const user = await requireUser(lang);
  await signOutEverywhere(user.id);
  await destroySession("user");
  redirect(localePath(lang, "/login"));
}

// The link from the NEW address (works without a session: the link is the proof).
export async function confirmEmailChangeAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const t = getAccountText(lang).settings;
  const result = await confirmEmailChange(field(formData, "token"), lang);
  if (result !== "ok") return failure(prev, t.confirmInvalid);
  return success(prev, t.confirmDone);
}
