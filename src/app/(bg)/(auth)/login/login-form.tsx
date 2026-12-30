"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { Turnstile } from "@/components/turnstile";
import { getFormText } from "@/i18n/forms";
import { localePath, type Lang } from "@/i18n";
import { initialFormState } from "@/lib/form-state";
import { loginAction } from "./actions";

export function LoginForm({
  siteKey,
  notice,
  lang = "bg",
}: {
  siteKey: string;
  notice?: string;
  lang?: Lang;
}) {
  const [state, action] = useActionState(loginAction, initialFormState);
  const t = getFormText(lang);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {notice && state.status === "idle" && (
        <p
          role="status"
          className="rounded-sm border border-line bg-card px-3 py-2"
        >
          {notice}
        </p>
      )}
      <FormMessage state={state} />
      <Field
        name="email"
        label={t.email}
        type="email"
        autoComplete="email"
        state={state}
        maxLength={254}
      />
      <Field
        name="password"
        label={t.password}
        type="password"
        autoComplete="current-password"
        state={state}
        maxLength={128}
      />
      {state.needsCaptcha && <Turnstile siteKey={siteKey} resetKey={state.nonce} lang={lang} />}
      <SubmitButton pendingText={t.wait}>{t.login.submit}</SubmitButton>
      <p className="flex flex-col gap-1 text-sm">
        <Link href={localePath(lang, "/forgot-password")} className="underline">
          {t.login.forgot}
        </Link>
        <Link href={localePath(lang, "/register")} className="underline">
          {t.login.noAccount}
        </Link>
      </p>
    </form>
  );
}
