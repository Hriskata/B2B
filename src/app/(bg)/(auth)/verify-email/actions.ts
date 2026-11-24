"use server";

import { redirect } from "next/navigation";
import { verifyCustomerEmail } from "@/lib/auth/customer";
import { localizeState, readLang } from "@/i18n/forms";
import { localePath } from "@/i18n";
import { failure, type FormState } from "@/lib/form-state";
import { field } from "@/lib/validation";

export async function verifyEmailAction(prev: FormState, formData: FormData): Promise<FormState> {
  const lang = readLang(formData);
  const result = await verifyCustomerEmail(field(formData, "token"));
  if (result === "invalid") {
    return localizeState(lang, failure(prev, "Връзката е невалидна или е изтекла."));
  }
  if (result === "pending_review") redirect(localePath(lang, "/pending-approval"));
  // A blocked or rejected account is not told anything new here.
  redirect(result === "active" ? `${localePath(lang, "/login")}?notice=email-verified` : localePath(lang, "/login"));
}
