"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { initialFormState } from "@/lib/form-state";
import { StatusIcon } from "../inquiries/status-look";
import { deleteAdminAction } from "../manage-actions";

// Owners only. Asks for their own password and a current 2FA code again.
export function DeleteAdminForm({
  targetId,
  targetEmail,
}: {
  targetId: string;
  targetEmail: string;
}) {
  const [state, action] = useActionState(
    deleteAdminAction,
    initialFormState,
  );
  return (
    <details className="mt-3">
      <summary className="btn btn-outline cursor-pointer list-none">
        <StatusIcon name="rejected" />
        Изтрий администратора
      </summary>
      <form
        action={action}
        className="mt-3 flex max-w-sm flex-col gap-3"
        noValidate
      >
        <input type="hidden" name="targetId" value={targetId} />
        <p className="text-sm">
          {targetEmail} ще бъде изтрит завинаги и ще загуби достъпа си. Записите му в журнала остават.
          Потвърдете, че сте вие:
        </p>
        <FormMessage state={state} />
        <Field
          name="password"
          label="Вашата парола"
          type="password"
          autoComplete="current-password"
          state={state}
          maxLength={128}
        />
        <Field
          name="code"
          label="Вашият код за 2FA"
          autoComplete="one-time-code"
          inputMode="numeric"
          required={false}
          hint="6 цифри от приложението. (При изключена 2FA за тестване може да е празно.)"
          state={state}
          maxLength={64}
        />
        <SubmitButton>Изтрий завинаги</SubmitButton>
      </form>
    </details>
  );
}
