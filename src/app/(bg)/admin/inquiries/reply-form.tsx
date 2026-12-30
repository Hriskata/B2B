"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-parts";
import { initialFormState } from "@/lib/form-state";
import { sendInquiryMessageAction } from "../manage-actions";
import { StatusIcon } from "./status-look";

// "Отговори" under an inquiry. The ids carry the inquiry id: there is one such
// form per inquiry on the page. The recipient is shown, not sent: the server
// takes it from the database.
export function ReplyForm({
  inquiryId,
  clientKey,
  to,
  defaultSubject,
  canMarkConfirmed,
}: {
  inquiryId: string;
  clientKey: string;
  to: string;
  defaultSubject: string;
  canMarkConfirmed: boolean;
}) {
  const [state, action] = useActionState(sendInquiryMessageAction, initialFormState);
  const subjectError = state.fieldErrors?.subject;
  const bodyError = state.fieldErrors?.body;
  return (
    <details className="mt-3">
      <summary className="btn btn-outline w-fit cursor-pointer list-none">
        <StatusIcon name="reply" />
        Отговори
      </summary>
      <form action={action} className="mt-3 flex max-w-2xl flex-col gap-3" noValidate>
        <input type="hidden" name="inquiryId" value={inquiryId} />
        <input type="hidden" name="clientKey" value={clientKey} />
        <p className="text-sm text-secondary">До: {to}</p>
        <FormMessage state={state} />
        <div className="flex flex-col gap-1">
          <label htmlFor={`subject-${inquiryId}`} className="font-medium">
            Тема
          </label>
          <input
            id={`subject-${inquiryId}`}
            name="subject"
            maxLength={150}
            required
            defaultValue={state.values?.subject ?? defaultSubject}
            aria-invalid={subjectError ? true : undefined}
            aria-describedby={subjectError ? `subject-error-${inquiryId}` : undefined}
            className="input"
          />
          {subjectError && (
            <p id={`subject-error-${inquiryId}`} className="text-sm text-ember-300">
              {subjectError}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`body-${inquiryId}`} className="font-medium">
            Съобщение
          </label>
          <textarea
            id={`body-${inquiryId}`}
            name="body"
            rows={8}
            maxLength={5000}
            required
            defaultValue={state.values?.body ?? ""}
            aria-invalid={bodyError ? true : undefined}
            aria-describedby={bodyError ? `body-error-${inquiryId}` : undefined}
            className="input"
          />
          {bodyError && (
            <p id={`body-error-${inquiryId}`} className="text-sm text-ember-300">
              {bodyError}
            </p>
          )}
        </div>
        {canMarkConfirmed && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="markConfirmed" defaultChecked={state.values?.markConfirmed === "on"} />
            Отбележи запитването като „Потвърдена“
          </label>
        )}
        <div>
          <SubmitButton pendingText="Изпращане…">Изпрати</SubmitButton>
        </div>
      </form>
    </details>
  );
}
