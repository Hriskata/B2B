"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form-parts";
import { initialFormState } from "@/lib/form-state";
import { createGroupAction } from "../../manage-actions";

export function AddGroupForm() {
  const [state, action] = useActionState(createGroupAction, initialFormState);
  return (
    <form action={action} className="flex max-w-md flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field name="nameBg" label="Име на български" state={state} maxLength={60} />
      <Field
        name="nameEn"
        label="Име на английски"
        hint="От него се прави адресът на групата, който после не се променя."
        state={state}
        maxLength={60}
      />
      <SubmitButton>Добави група</SubmitButton>
    </form>
  );
}
