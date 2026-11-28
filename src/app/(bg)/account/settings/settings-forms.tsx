"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { getAccountText } from "@/i18n/account";
import { localePath, type Lang } from "@/i18n";
import { DEFAULT_COUNTRY, ruleFor, type CountryOption } from "@/lib/company-number";
import { initialFormState } from "@/lib/form-state";
import {
  changeEmailAction,
  changePasswordAction,
  confirmEmailChangeAction,
  requestCompanyChangeAction,
  updateProfileAction,
} from "./actions";

// The forms of the customer's settings page. Each one sends its language so
// the server answers in it. Passwords are never sent back after an error.

export function ProfileForm({
  lang,
  fullName,
  phone,
}: {
  lang: Lang;
  fullName: string;
  phone: string;
}) {
  const t = getAccountText(lang).settings;
  const [state, action] = useActionState(updateProfileAction, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <Field name="fullName" label={t.fullName} autoComplete="name" defaultValue={fullName} state={state} maxLength={120} />
      <Field
        name="phone"
        label={t.phone}
        autoComplete="tel"
        inputMode="text"
        hint={t.phoneHint}
        defaultValue={phone}
        required={false}
        state={state}
        maxLength={30}
      />
      <SubmitButton pendingText={t.wait}>{t.save}</SubmitButton>
    </form>
  );
}

export function EmailForm({ lang }: { lang: Lang }) {
  const t = getAccountText(lang).settings;
  const [state, action] = useActionState(changeEmailAction, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <Field name="newEmail" label={t.newEmail} type="email" autoComplete="email" state={state} maxLength={254} />
      <Field
        name="currentPassword"
        label={t.currentPassword}
        type="password"
        autoComplete="current-password"
        state={state}
        maxLength={128}
      />
      <SubmitButton pendingText={t.wait}>{t.emailSubmit}</SubmitButton>
    </form>
  );
}

export function PasswordForm({ lang, rules }: { lang: Lang; rules: string }) {
  const t = getAccountText(lang).settings;
  const [state, action] = useActionState(changePasswordAction, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <Field
        name="currentPassword"
        label={t.currentPassword}
        type="password"
        autoComplete="current-password"
        state={state}
        maxLength={128}
      />
      <Field
        name="newPassword"
        label={t.newPassword}
        type="password"
        autoComplete="new-password"
        hint={rules}
        state={state}
        maxLength={128}
      />
      <Field
        name="confirm"
        label={t.repeatPassword}
        type="password"
        autoComplete="new-password"
        state={state}
        maxLength={128}
      />
      <SubmitButton pendingText={t.wait}>{t.passwordSubmit}</SubmitButton>
    </form>
  );
}

export function CompanyForm({
  lang,
  countries,
  current,
}: {
  lang: Lang;
  countries: CountryOption[];
  current: { country: string; name: string };
}) {
  const t = getAccountText(lang).settings;
  const [state, action] = useActionState(requestCompanyChangeAction, initialFormState);
  const [country, setCountry] = useState<string>(current.country || DEFAULT_COUNTRY);
  const rule = ruleFor(country, lang);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <div className="flex flex-col gap-1">
        <label htmlFor="f-country" className="font-medium">
          {t.country}
        </label>
        <select
          id="f-country"
          name="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-invalid={state.fieldErrors?.country ? true : undefined}
          className="input"
        >
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {state.fieldErrors?.country && (
          <p role="alert" className="text-sm text-ember-300">
            {state.fieldErrors.country}
          </p>
        )}
      </div>
      <Field
        name="companyName"
        label={t.companyName}
        autoComplete="organization"
        defaultValue={current.name}
        state={state}
        maxLength={200}
      />
      {/* A new country means a new format: the field starts empty. */}
      <Field
        key={country}
        name="companyNumber"
        label={rule.label}
        inputMode={rule.kind === "eik" || rule.kind === "ein" ? "numeric" : "text"}
        hint={rule.hint}
        state={state}
        maxLength={rule.maxLength}
      />
      <SubmitButton pendingText={t.wait}>{t.companySubmit}</SubmitButton>
    </form>
  );
}

// The page behind the link in the mail to the NEW address. The change is
// made on a button press (POST), not when the page opens: mail scanners that
// open links must not use up the one-time link.
export function ConfirmEmailChangeForm({ token, lang }: { token: string; lang: Lang }) {
  const t = getAccountText(lang).settings;
  const [state, action] = useActionState(confirmEmailChangeAction, initialFormState);
  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage state={state} />
        <p>
          <Link href={localePath(lang, "/login")} className="btn btn-primary">
            {t.login}
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <p>{t.confirmText}</p>
      <SubmitButton pendingText={t.wait}>{t.confirmButton}</SubmitButton>
    </form>
  );
}
