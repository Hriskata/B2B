"use server";

import { removeProductPhoto, setProductPhoto } from "@/lib/admin/product-photos";
import { MAX_PHOTO_BYTES } from "@/lib/photo-limits";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  changeAdminAccess,
  createAdminAccount,
  deleteAdminAccount,
  resendAdminInvite,
  resetAdminTwoFactor,
} from "@/lib/admin/admins";
import { notifyCustomerOfRejectedCompanyChange, reviewCompanyChange } from "@/lib/admin/company-changes";
import { decideInquiry, notifyCustomerOfStatus, setInquiryStatus } from "@/lib/admin/inquiries";
import { sendInquiryMessage } from "@/lib/admin/inquiry-messages";
import { isAdminSettableStatus, statusSendsMail } from "@/lib/inquiry-status";
import { setCompanyBlocked, setUserBlocked } from "@/lib/admin/accounts";
import { isRegistrationGroup, REVIEW_NOTICE_COOKIE, reviewRegistration } from "@/lib/admin/registrations";
import { createProduct, updateProduct } from "@/lib/admin/products";
import { authorize, authorizeOwner } from "@/lib/auth/current";
import { can, canManageAccess, fromLevel, isAdminLevel } from "@/lib/permissions";
import { isValidSlug } from "@/lib/catalog";
import { normalizeConnector } from "@/lib/connectors";
import { parseAdapterTypes, parsePigtails } from "@/lib/adapter-options";
import { parseLayoutVariants } from "@/lib/layout-variant";
import { parseFiberGrades } from "@/lib/fiber-variants";
import { getEnv } from "@/lib/env";
import { failure, MESSAGES, success, type FormState } from "@/lib/form-state";
import { parsePriceToCents } from "@/lib/money";
import { initialFormState } from "@/lib/form-state";
import { createGroup, deleteGroup } from "@/lib/admin/groups";
import { groupExists } from "@/lib/groups";
import { emailSchema, field, firstErrors } from "@/lib/validation";

// Every action here asks the SERVER whether the logged-in admin holds the
// needed permission, and changes nothing when they do not. Hiding buttons in
// the UI is only a convenience.

const NO_PERMISSION = "Нямате право на тази промяна.";

const productFields = z.object({
  name: z.string().trim().min(2, "Въведете име (поне 2 знака).").max(200, "Името е твърде дълго."),
  description: z
    .string()
    .trim()
    .min(1, "Въведете описание.")
    .max(5000, "Описанието е твърде дълго (до 5000 знака)."),
  descriptionEn: z.string().trim().max(5000, "Описанието е твърде дълго (до 5000 знака).").optional(),
  sortOrder: z.coerce
    .number({ error: "Въведете число." })
    .int("Въведете цяло число.")
    .min(0, "От 0 до 9999.")
    .max(9999, "От 0 до 9999."),
});

const slugField = z
  .string()
  .refine(isValidSlug, "Само малки латински букви, цифри и тирета (например: moy-produkt).");

const SPEC_NUMBER_FIELDS = [
  ["ports", "Портове"],
  ["mpoPorts", "MPO портове"],
  ["fibers", "Влакна"],
  ["maxFibersVariant", "Варианти до (влакна)"],
  ["rackUnits", "Височина (RU)"],
] as const;

// Empty = unknown (null). Anything else must be a whole number from 1 to 99999.
function optionalCount(value: string): number | null | "invalid" {
  if (value === "") return null;
  if (!/^\d{1,5}$/.test(value)) return "invalid";
  const n = Number(value);
  return n >= 1 ? n : "invalid";
}

function triState(value: string): boolean | null | "invalid" {
  if (value === "") return null;
  return value === "1" ? true : value === "0" ? false : "invalid";
}

export async function saveProductAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorize("edit_catalog");
  if (!auth.ok) return failure(prev, NO_PERMISSION);

  const id = field(formData, "id");
  const values = {
    slug: field(formData, "slug"),
    name: field(formData, "name"),
    description: field(formData, "description"),
    descriptionEn: field(formData, "descriptionEn"),
    sortOrder: field(formData, "sortOrder"),
    price: field(formData, "price"),
    published: formData.get("published") === "on" ? "on" : "",
    series: field(formData, "series"),
    connector: field(formData, "connector"),
    ports: field(formData, "ports"),
    mpoPorts: field(formData, "mpoPorts"),
    fibers: field(formData, "fibers"),
    maxFibersVariant: field(formData, "maxFibersVariant"),
    rackUnits: field(formData, "rackUnits"),
    polish: field(formData, "polish"),
    fiberGrades: field(formData, "fiberGrades"),
    adapterTypes: field(formData, "adapterTypes"),
    pigtails: field(formData, "pigtails"),
    layoutVariants: field(formData, "layoutVariants"),
    splice: field(formData, "splice"),
    frontDoor: field(formData, "frontDoor"),
  };

  const parsed = productFields.safeParse(values);
  const fieldErrors = parsed.success ? {} : firstErrors(parsed.error);
  if (!id) {
    const slug = slugField.safeParse(values.slug);
    if (!slug.success) fieldErrors.slug = slug.error.issues[0].message;
  }
  const priceCents = parsePriceToCents(values.price);
  if (priceCents === "invalid") {
    fieldErrors.price = "Въведете сума като 12,50 (над 0) или оставете празно.";
  }

  // Technical data (all optional).
  const counts: Record<string, number | null> = {};
  for (const [key, label] of SPEC_NUMBER_FIELDS) {
    const n = optionalCount(values[key]);
    if (n === "invalid") fieldErrors[key] = `${label}: цяло число от 1 до 99999 или празно.`;
    else counts[key] = n;
  }
  const series = values.series === "" ? null : (await groupExists(values.series)) ? values.series : "invalid";
  if (series === "invalid") fieldErrors.series = "Изберете серия от списъка.";
  const splice = triState(values.splice);
  const frontDoor = triState(values.frontDoor);
  if (splice === "invalid") fieldErrors.splice = "Изберете от списъка.";
  if (frontDoor === "invalid") fieldErrors.frontDoor = "Изберете от списъка.";
  // Only the connectors of the brief (LC, SC, MPO, E2000, MDC), alone or as "LC/MPO".
  const connector = values.connector === "" ? null : normalizeConnector(values.connector);
  if (values.connector !== "" && connector === null) {
    fieldErrors.connector = "Позволени: LC, SC, MPO, E2000, MDC, по един или с наклонена черта (LC/MPO).";
  }
  const fiberGrades = parseFiberGrades(values.fiberGrades);
  if (fiberGrades === null) fieldErrors.fiberGrades = "Позволени: OS2, OM4, разделени със запетая.";
  const adapterTypes = parseAdapterTypes(values.adapterTypes);
  if (adapterTypes === null) fieldErrors.adapterTypes = "Позволени: standard, shuttered, разделени със запетая.";
  const pigtails = parsePigtails(values.pigtails);
  if (pigtails === null) fieldErrors.pigtails = "Позволени: without, standard, ribbon, разделени със запетая.";
  const layoutVariants = parseLayoutVariants(values.layoutVariants);
  if (layoutVariants === null) fieldErrors.layoutVariants = "Позволени: standard, crossed, разделени със запетая.";
  // Without repeats: each variant is one choice in the inquiry form.
  const polish = [
    ...new Set(
      values.polish
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
  if (polish.length > 10 || polish.some((v) => v.length > 30)) {
    fieldErrors.polish = "До 10 варианта, разделени със запетая (всеки до 30 знака).";
  }

  if (
    !parsed.success || priceCents === "invalid" || series === "invalid" || splice === "invalid" ||
    frontDoor === "invalid" || fiberGrades === null || adapterTypes === null || pigtails === null || layoutVariants === null || Object.keys(fieldErrors).length > 0) {
    return failure(prev, MESSAGES.invalidInput, { fieldErrors, values });
  }

  const actor = { id: auth.admin.id, email: auth.admin.email };
  const common = {
    name: parsed.data.name,
    description: parsed.data.description,
    descriptionEn: parsed.data.descriptionEn || null,
    sortOrder: parsed.data.sortOrder,
    published: values.published === "on",
    priceCents,
    series,
    connector,
    ports: counts.ports,
    mpoPorts: counts.mpoPorts,
    fibers: counts.fibers,
    maxFibersVariant: counts.maxFibersVariant,
    rackUnits: counts.rackUnits,
    polish,
    fiberGrades: fiberGrades ?? [],
    adapterTypes: adapterTypes ?? [],
    pigtails: pigtails ?? [],
    layoutVariants: layoutVariants ?? [],
    splice,
    frontDoor,
  };

  if (!id) {
    const result = await createProduct(actor, { ...common, slug: values.slug });
    if (!result.ok) {
      return failure(prev, MESSAGES.invalidInput, {
        fieldErrors: result.error === "group_gone"
          ? { series: "Изберете серия от списъка." }
          : { slug: "Вече има продукт с този адрес." },
        values,
      });
    }
    redirect("/admin/products");
  }

  const result = await updateProduct(actor, id, common);
  if (result === "not_found") return failure(prev, "Продуктът не е намерен.");
  if (result === "group_gone") {
    return failure(prev, MESSAGES.invalidInput, { fieldErrors: { series: "Изберете серия от списъка." }, values });
  }
  refresh();
  return success(prev, "Промените са запазени.");
}

export async function createGroupAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorize("edit_catalog");
  if (!auth.ok) return failure(prev, NO_PERMISSION);
  const values = { nameBg: field(formData, "nameBg").trim(), nameEn: field(formData, "nameEn").trim() };
  const fieldErrors: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value.length < 2 || value.length > 60) fieldErrors[key] = "Име от 2 до 60 знака.";
  }
  if (Object.keys(fieldErrors).length > 0) return failure(prev, MESSAGES.invalidInput, { fieldErrors, values });
  const result = await createGroup({ id: auth.admin.id, email: auth.admin.email }, values);
  if (result !== "ok") {
    const message =
      result === "taken" ? "Вече има група с такова английско име." : "Английското име трябва да е с латински букви.";
    return failure(prev, MESSAGES.invalidInput, { fieldErrors: { nameEn: message }, values });
  }
  refresh();
  return success(initialFormState, "Групата е добавена и вече е на сайта.");
}

export async function deleteGroupAction(formData: FormData): Promise<void> {
  const auth = await authorize("edit_catalog");
  if (!auth.ok) return;
  await deleteGroup({ id: auth.admin.id, email: auth.admin.email }, field(formData, "key"));
  refresh();
}

// Plain form actions (no state): used by buttons in the customers list.
export async function setUserBlockedAction(formData: FormData): Promise<void> {
  const auth = await authorize("block_accounts");
  if (!auth.ok) return;
  await setUserBlocked(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "userId"),
    formData.get("blocked") === "true",
  );
  refresh(); // show the new state in the list
}

export async function setCompanyBlockedAction(formData: FormData): Promise<void> {
  const auth = await authorize("block_accounts");
  if (!auth.ok) return;
  await setCompanyBlocked(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "companyId"),
    formData.get("blocked") === "true",
  );
  refresh();
}

// Approves or rejects a registration, waiting or decided before. The customer
// is told by email; the decision goes to the journal.
export async function reviewRegistrationAction(formData: FormData): Promise<void> {
  const auth = await authorize("review_registrations");
  if (!auth.ok) return;
  const decision = field(formData, "decision");
  if (decision !== "approve" && decision !== "reject") return;
  const raw = field(formData, "from");
  const from = isRegistrationGroup(raw) ? raw : "waiting";
  const result = await reviewRegistration(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "userId"),
    decision,
    from,
  );
  // Another admin may have decided first: say so, the earlier decision stands.
  // The notice goes in a short-lived cookie, not in the address, so a link
  // cannot show an admin a decision they did not make.
  const notice =
    result === "not_found" ? "already-decided" : result === "mail_failed" ? `${decision}-mail-failed` : decision;
  (await cookies()).set(REVIEW_NOTICE_COOKIE, notice, {
    httpOnly: true,
    sameSite: "strict",
    secure: getEnv().APP_URL.startsWith("https://"),
    path: "/admin/registrations",
    maxAge: 30,
  });
  redirect(from === "waiting" ? "/admin/registrations" : `/admin/registrations?status=${from}`);
}

// Approves or rejects a customer's request to change the company data of
// their profile (D-22). Same right as the review of registrations; the
// decision is final and goes to the journal; a rejection also emails the
// customer. A blocked target company cannot be approved into: the request
// stays pending.
export async function reviewCompanyChangeAction(formData: FormData): Promise<void> {
  const auth = await authorize("review_registrations");
  if (!auth.ok) return;
  const decision = field(formData, "decision");
  if (decision !== "approve" && decision !== "reject") return;
  const requestId = field(formData, "requestId");
  const result = await reviewCompanyChange(
    { id: auth.admin.id, email: auth.admin.email },
    requestId,
    decision === "approve" ? "approved" : "rejected",
  );
  // Only a rejection is mailed to the customer (decided 28.11.2026).
  if (result === "ok" && decision === "reject") after(() => notifyCustomerOfRejectedCompanyChange(requestId));
  refresh();
}

// Adds an admin who gets an emailed link to set their own password. Only
// roles with "manage_admins", with the editor's password and 2FA code again.
export async function createAdminAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorize("manage_admins");
  if (!auth.ok) return failure(prev, NO_PERMISSION);

  const rawEmail = field(formData, "email");
  const level = field(formData, "role");
  const values = { email: rawEmail, role: level };
  const email = emailSchema.safeParse(rawEmail);
  const fieldErrors: Record<string, string> = {};
  if (!email.success) fieldErrors.email = "Въведете валиден имейл адрес.";
  if (!isAdminLevel(level)) fieldErrors.role = "Изберете роля от списъка.";
  if (!email.success || !isAdminLevel(level)) {
    return failure(prev, MESSAGES.invalidInput, { fieldErrors, values });
  }
  // Only an owner makes owners: otherwise an editor could invite an owner
  // account of their own and open the access page through it.
  if (level === "owner" && !canManageAccess(auth.admin)) return failure(prev, NO_PERMISSION, { values });
  const { role, kind } = fromLevel(level);

  const result = await createAdminAccount(
    { id: auth.admin.id, email: auth.admin.email },
    email.data,
    role,
    kind,
    field(formData, "password"),
    field(formData, "code"),
  );
  if (!result.ok) {
    if (result.error === "rate_limited") return failure(prev, MESSAGES.rateLimited, { values });
    if (result.error === "invalid_credentials") {
      return failure(prev, "Невалидна парола или код.", { values });
    }
    return failure(prev, MESSAGES.invalidInput, {
      fieldErrors: { email: "Вече има админ с този имейл." },
      values,
    });
  }
  refresh(); // the admins list shows the new admin
  return success(
    prev,
    result.mailed
      ? `Администраторът ${email.data} е добавен и получи имейл с връзка за задаване на парола (важи 72 часа). При първия вход ще настрои 2FA.`
      : `Администраторът ${email.data} е добавен, но имейлът с поканата НЕ беше изпратен. Изпратете поканата отново от списъка по-долу.`,
  );
}

// A new invite link for an admin who has not set a password yet. Only roles
// with "manage_admins"; the link goes only to that admin's own email.
export async function resendAdminInviteAction(formData: FormData): Promise<void> {
  const auth = await authorize("manage_admins");
  if (!auth.ok) return;
  await resendAdminInvite({ id: auth.admin.id, email: auth.admin.email }, field(formData, "adminId"));
  refresh();
}

// The access page (owners only, see canManageAccess): another admin's role.
export async function setAdminRoleAction(formData: FormData): Promise<void> {
  const auth = await authorizeOwner();
  if (!auth.ok) return;
  const level = field(formData, "role");
  if (!isAdminLevel(level)) return;
  await changeAdminAccess({ id: auth.admin.id, email: auth.admin.email }, field(formData, "adminId"), { level });
  refresh();
}

// Deletes another admin. Owners only, with their password and 2FA code again.
export async function deleteAdminAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorizeOwner();
  if (!auth.ok) return failure(prev, NO_PERMISSION);
  const result = await deleteAdminAccount(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "targetId"),
    field(formData, "password"),
    field(formData, "code"),
  );
  switch (result) {
    case "ok":
      refresh();
      return success(prev, "Администраторът е изтрит.");
    case "rate_limited":
      return failure(prev, MESSAGES.rateLimited);
    case "self":
      return failure(prev, "Не можете да изтриете собствения си профил.");
    case "forbidden":
      return failure(prev, NO_PERMISSION);
    case "not_found":
      return failure(prev, "Админът не е намерен.");
    default:
      return failure(prev, "Невалидна парола или код.");
  }
}

// The access page: stop or restore another admin's access. The form asks for
// a second confirmation before "blocked" is sent.
export async function setAdminAccessAction(formData: FormData): Promise<void> {
  const auth = await authorizeOwner();
  if (!auth.ok) return;
  const status = field(formData, "status");
  if (status !== "active" && status !== "blocked") return;
  await changeAdminAccess({ id: auth.admin.id, email: auth.admin.email }, field(formData, "adminId"), { status });
  refresh();
}

// Take or decline an inquiry of an inactive company. The first decision
// stands; the customer is not told.
export async function decideInquiryAction(formData: FormData): Promise<void> {
  const auth = await authorize("decide_inquiries");
  if (!auth.ok) return;
  const decision = field(formData, "decision");
  if (decision !== "accepted" && decision !== "declined") return;
  await decideInquiry({ id: auth.admin.id, email: auth.admin.email }, field(formData, "inquiryId"), decision);
  refresh();
}

// Confirm, mark as sent or reject an inquiry. Only "преглед + редакция"
// (checked on the server). "Sent" and "rejected" are final and email the
// customer, after the answer; "confirmed" sends nothing.
export async function setInquiryStatusAction(formData: FormData): Promise<void> {
  const auth = await authorize("update_inquiry_status");
  if (!auth.ok) return;
  const status = field(formData, "status");
  if (!isAdminSettableStatus(status)) return;
  const inquiryId = field(formData, "inquiryId");
  const result = await setInquiryStatus({ id: auth.admin.id, email: auth.admin.email }, inquiryId, status);
  if (result === "ok" && statusSendsMail(status)) after(() => notifyCustomerOfStatus(inquiryId, status));
  refresh();
}

const messageFields = z.object({
  subject: z
    .string()
    .trim()
    .min(1, "Въведете тема.")
    .max(150, "Темата е твърде дълга (до 150 знака).")
    .refine((v) => !/[\r\n]/.test(v), "Темата е на един ред."),
  body: z.string().trim().min(1, "Напишете съобщение.").max(5000, "Съобщението е твърде дълго (до 5000 знака)."),
});

// A letter to the customer of an inquiry (D-38). Only "преглед + редакция".
export async function sendInquiryMessageAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorize("message_inquiries");
  if (!auth.ok) return failure(prev, NO_PERMISSION);

  // The checkbox changes the status, so it needs that right too.
  const markConfirmed = formData.get("markConfirmed") === "on" && can(auth.admin.role, "update_inquiry_status");
  const values = {
    subject: field(formData, "subject"),
    body: field(formData, "body"),
    markConfirmed: markConfirmed ? "on" : "",
  };
  const parsed = messageFields.safeParse(values);
  const clientKey = z.uuid().safeParse(field(formData, "clientKey"));
  if (!parsed.success) {
    return failure(prev, MESSAGES.invalidInput, { fieldErrors: firstErrors(parsed.error), values });
  }
  if (!clientKey.success) return failure(prev, MESSAGES.generic, { values });

  const result = await sendInquiryMessage(
    { id: auth.admin.id, email: auth.admin.email },
    { inquiryId: field(formData, "inquiryId"), ...parsed.data, clientKey: clientKey.data, markConfirmed },
  );
  refresh(); // the list shows the letter, and the form gets a new key
  switch (result) {
    case "sent":
      // A confirmed inquiry leaves the open tab together with its form, so
      // follow it: the letter is listed on the card in the new tab.
      if (markConfirmed) redirect("/admin/inquiries?status=confirmed");
      return success(prev, "Писмото е изпратено.");
    case "in_progress":
      return failure(prev, "Писмото още се изпраща. Изчакайте и проверете списъка с изпратени писма.", { values });
    case "mail_failed":
      return failure(prev, "Писмото НЕ беше изпратено (пощенският сървър не го прие). Опитайте отново.", { values });
    case "rate_limited":
      return failure(prev, MESSAGES.rateLimited, { values });
    case "inactive_company":
      return failure(prev, "Фирмата е неактивна в регистъра. Първо поемете запитването.", { values });
    default:
      return failure(prev, "Запитването не е намерено.");
  }
}

export async function resetAdminTwoFactorAction(
  prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const auth = await authorize("reset_admin_2fa");
  if (!auth.ok) return failure(prev, NO_PERMISSION);

  const result = await resetAdminTwoFactor(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "targetId"),
    field(formData, "password"),
    field(formData, "code"),
  );
  switch (result) {
    case "ok":
      refresh(); // the admins list shows the new 2FA state
      return success(prev, "2FA е нулирана. Засегнатият админ е уведомен по имейл.");
    case "rate_limited":
      return failure(prev, MESSAGES.rateLimited);
    case "self":
      return failure(prev, "Не можете да нулирате собствената си 2FA.");
    case "not_found":
      return failure(prev, "Админът не е намерен.");
    default:
      return failure(prev, "Невалидна парола или код.");
  }
}

export async function uploadPhotoAction(prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await authorize("edit_catalog");
  if (!auth.ok) return failure(prev, NO_PERMISSION);
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return failure(prev, "Изберете файл.");
  if (file.size > MAX_PHOTO_BYTES) return failure(prev, BAD_PHOTO);
  const result = await setProductPhoto(
    { id: auth.admin.id, email: auth.admin.email },
    field(formData, "productId"),
    Buffer.from(await file.arrayBuffer()),
  );
  if (result === "not_found") return failure(prev, "Продуктът не е намерен.");
  if (result === "bad_image") return failure(prev, BAD_PHOTO);
  refresh();
  return success(prev, "Снимката е качена.");
}

export async function removePhotoAction(formData: FormData): Promise<void> {
  const auth = await authorize("edit_catalog");
  if (!auth.ok) return;
  await removeProductPhoto({ id: auth.admin.id, email: auth.admin.email }, field(formData, "productId"));
  refresh();
}

const BAD_PHOTO = "Файлът трябва да е JPG, PNG или WebP до 5 MB.";
