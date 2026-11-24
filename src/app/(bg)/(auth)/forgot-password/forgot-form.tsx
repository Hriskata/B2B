"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { Turnstile } from "@/components/turnstile";
import { getFormText } from "@/i18n/forms";
import type { Lang } from "@/i18n";
import { initialFormState, type FormState } from "@/lib/form-state";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

// Shared by the customer and the admin "forgot password" pages.
export function ForgotPasswordForm({
  action,
  siteKey,
  backHref,
  lang = "bg",
}: {
  action: Action;
  siteKey: string;
  backHref: string;
  lang?: Lang;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const t = getFormText(lang);

  if (state.status === "success") {
    return <FormMessage state={state} />;
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <Field
        name="email"
        label={t.email}
        type="email"
        autoComplete="email"
        state={state}
        maxLength={254}
      />
      <Turnstile siteKey={siteKey} resetKey={state.nonce} lang={lang} />
      <SubmitButton pendingText={t.wait}>{t.forgot.submit}</SubmitButton>
      <p className="text-sm">
        <Link href={backHref} className="underline">
          {t.forgot.back}
        </Link>
      </p>
    </form>
  );
}
