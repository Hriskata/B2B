"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { getFormText, translateMessage } from "@/i18n/forms";
import type { Lang } from "@/i18n";
import { initialFormState, type FormState } from "@/lib/form-state";
import { PASSWORD_RULES_TEXT } from "@/lib/password-policy";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

// Shared by the customer and the admin "set new password" pages.
export function ResetPasswordForm({
  action,
  token,
  lang = "bg",
}: {
  action: Action;
  token: string;
  lang?: Lang;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const t = getFormText(lang);
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <Field
        name="password"
        label={t.reset.newPassword}
        type="password"
        autoComplete="new-password"
        hint={translateMessage(lang, PASSWORD_RULES_TEXT)}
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
      <SubmitButton pendingText={t.wait}>{t.reset.submit}</SubmitButton>
    </form>
  );
}
