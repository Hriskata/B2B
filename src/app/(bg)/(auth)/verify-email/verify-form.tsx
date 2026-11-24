"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-parts";
import { getFormText } from "@/i18n/forms";
import type { Lang } from "@/i18n";
import { initialFormState } from "@/lib/form-state";
import { verifyEmailAction } from "./actions";

// Verification happens on a button press (POST), not when the page opens:
// mail scanners that open links must not use up the one-time token.
export function VerifyEmailForm({ token, lang = "bg" }: { token: string; lang?: Lang }) {
  const [state, action] = useActionState(verifyEmailAction, initialFormState);
  const t = getFormText(lang);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="lang" value={lang} />
      <FormMessage state={state} />
      <p>{t.verify.press}</p>
      <SubmitButton pendingText={t.wait}>{t.verify.submit}</SubmitButton>
    </form>
  );
}
