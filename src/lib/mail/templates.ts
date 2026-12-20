import "server-only";
import { getEnv } from "../env";
import type { Lang } from "../../i18n";
import { localePath } from "../../i18n";
import { choiceText } from "../product-options";
import type { Mail } from "./send";

// DRAFT texts for the customer and admin emails of phase 1. They are not
// final: the plan asks for all email texts to be approved in one place.

function link(path: string, token: string): string {
  return `${getEnv().APP_URL.replace(/\/$/, "")}${path}?token=${encodeURIComponent(token)}`;
}

export function verifyEmailMail(to: string, token: string, hours: number, lang: Lang = "bg"): Mail {
  if (lang === "en") {
    return {
      to,
      subject: "Confirm your email address",
      text: [
        "Hello,",
        "",
        "We received a registration request with this email address. To complete it, open the link:",
        link(localePath("en", "/verify-email"), token),
        "",
        `The link is valid for ${hours} hours and can be used only once.`,
        "If you did not make this request, simply ignore this message.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Потвърдете имейл адреса си",
    text: [
      "Здравейте,",
      "",
      "Получихме заявка за регистрация с този имейл адрес. За да я завършите, отворете връзката:",
      link("/verify-email", token),
      "",
      `Връзката важи ${hours} часа и може да се ползва само веднъж.`,
      "Ако не сте подавали заявка, просто игнорирайте това съобщение.",
    ].join("\n"),
  };
}

export function alreadyRegisteredMail(to: string, lang: Lang = "bg"): Mail {
  if (lang === "en") {
    return {
      to,
      subject: "A registration attempt with your email",
      text: [
        "Hello,",
        "",
        "Someone tried to register with this email address, but there is already an account for it.",
        `You can log in at ${getEnv().APP_URL.replace(/\/$/, "")}/en/login or reset your password from the login page.`,
        "",
        "If it was not you, you do not need to do anything.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Опит за регистрация с вашия имейл",
    text: [
      "Здравейте,",
      "",
      "Някой опита да се регистрира с този имейл адрес, но за него вече има профил.",
      `Можете да влезете от ${getEnv().APP_URL.replace(/\/$/, "")}/login или да възстановите паролата си от страницата за вход.`,
      "",
      "Ако не сте вие, не е нужно да правите нищо.",
    ].join("\n"),
  };
}

export function resetPasswordMail(
  to: string,
  token: string,
  minutes: number,
  area: "user" | "admin",
  lang: Lang = "bg",
): Mail {
  if (lang === "en" && area === "user") {
    return {
      to,
      subject: "Reset your password",
      text: [
        "Hello,",
        "",
        "We received a request for a new password. To set one, open the link:",
        link(localePath("en", "/reset-password"), token),
        "",
        `The link is valid for ${minutes} minutes and can be used only once.`,
        "If you did not make this request, ignore this message: your password stays unchanged.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Възстановяване на парола",
    text: [
      "Здравейте,",
      "",
      "Получихме заявка за нова парола. За да зададете такава, отворете връзката:",
      link(area === "admin" ? "/admin/reset-password" : "/reset-password", token),
      "",
      `Връзката важи ${minutes} минути и може да се ползва само веднъж.`,
      "Ако не сте подавали заявка, игнорирайте съобщението - паролата ви остава непроменена.",
    ].join("\n"),
  };
}

// Invite of a new admin (decided 11.11.2026): a one-time link to set their
// own password; no password is ever sent or shown.
export function adminInviteMail(to: string, addedBy: string, token: string, hours: number): Mail {
  return {
    to,
    subject: "Покана за администратор",
    text: [
      "Здравейте,",
      "",
      `${addedBy} ви добави като администратор. За да зададете парола, отворете връзката:`,
      link("/admin/invite", token),
      "",
      `Връзката важи ${hours} часа и може да се ползва само веднъж.`,
      "След това влезте и настройте двуфакторна автентикация.",
      "",
      "Ако не очаквате това, свържете се с останалите администратори.",
    ].join("\n"),
  };
}

export function twoFactorResetMail(to: string, resetBy: string): Mail {
  return {
    to,
    subject: "Двуфакторната ви автентикация беше нулирана",
    text: [
      "Здравейте,",
      "",
      `Двуфакторната автентикация на вашия админ профил беше нулирана от ${resetBy}.`,
      "Всички ваши активни сесии са прекратени. При следващия вход ще трябва да настроите 2FA отново.",
      `Вход: ${getEnv().APP_URL.replace(/\/$/, "")}/admin/login`,
      "",
      "Ако не очаквате това, свържете се веднага с останалите администратори.",
    ].join("\n"),
  };
}

// Manual review (phase 2). DRAFT texts, like the rest of this file.

// Only the country (from our own list) is in the mail. The company name and
// email are typed by the customer and could carry a link or fake text inside
// a mail from our own sender; the admin sees them in the portal.
export function registrationPendingAdminMail(to: string, country: string): Mail {
  return {
    to,
    subject: "Нова регистрация чака преглед",
    text: [
      "Здравейте,",
      "",
      `Нова регистрация на фирма от държава ${country} чака ръчен преглед.`,
      "",
      `Преглед: ${getEnv().APP_URL.replace(/\/$/, "")}/admin/registrations`,
    ].join("\n"),
  };
}

export function registrationApprovedMail(to: string): Mail {
  return {
    to,
    subject: "Регистрацията ви е одобрена",
    text: [
      "Здравейте,",
      "",
      "Регистрацията на вашата фирма е одобрена. Вече можете да влезете и да изпращате запитвания:",
      `${getEnv().APP_URL.replace(/\/$/, "")}/login`,
    ].join("\n"),
  };
}

export function registrationRejectedMail(to: string): Mail {
  return {
    to,
    subject: "Регистрацията ви не е одобрена",
    text: [
      "Здравейте,",
      "",
      "За съжаление не можем да одобрим регистрацията на вашата фирма.",
      "Ако смятате, че това е грешка, свържете се с нас.",
    ].join("\n"),
  };
}

// New inquiry (phase 4), to the owners. DRAFT text. Only product names from
// our own catalog and the quantities are in the mail: the company name,
// contact and message are typed by the customer and are read in the portal.
export function inquiryAdminMail(
  to: string,
  items: { name: string; quantity: number; polish: string | null; fibers: number | null; layout?: string | null }[],
  companyInactive: boolean,
): Mail {
  // Catalog names and settings the server checked against the catalog only.
  const line = (i: (typeof items)[number]) => {
    const choice = choiceText(i);
    return `- ${i.name}${choice ? ` (${choice})` : ""}: ${i.quantity} бр.`;
  };
  return {
    to,
    subject: companyInactive ? "Ново запитване (неактивна фирма)" : "Ново запитване",
    text: [
      "Здравейте,",
      "",
      "Получено е ново запитване за:",
      ...items.map(line),
      "",
      ...(companyInactive
        ? ["Фирмата е неактивна в регистъра. Решете в портала дали да поемете запитването.", ""]
        : []),
      `Подробности: ${getEnv().APP_URL.replace(/\/$/, "")}/admin/inquiries`,
    ].join("\n"),
  };
}

// A letter an admin wrote in the portal (D-38). The admin's own text, then a
// short note in the customer's language saying which inquiry it is about. The
// number in the subject is there so a reply can later be matched to it.
export function inquiryReplyMail(
  to: string,
  m: { subject: string; body: string; inquiryId: string; inquiryDate: Date; lang: Lang },
): Mail {
  const base = getEnv().APP_URL.replace(/\/$/, "");
  const url = `${base}${localePath(m.lang, `/account/inquiries/${m.inquiryId}`)}`;
  const date = new Intl.DateTimeFormat(m.lang === "en" ? "en-GB" : "bg-BG", {
    dateStyle: "medium",
    timeZone: "Europe/Sofia",
  }).format(m.inquiryDate);
  const number = m.inquiryId.slice(0, 8).toUpperCase();
  return {
    to,
    subject: `${m.subject} [№ ${number}]`,
    text: [
      m.body,
      "",
      "-- ",
      "ODFFiber",
      m.lang === "en" ? `About your inquiry of ${date}: ${url}` : `Относно запитването ви от ${date}: ${url}`,
    ].join("\n"),
  };
}

// Status of an inquiry changed to "sent" or "rejected" (decided 28.11.2026),
// to the customer, in the language of the page the inquiry was sent from.
// DRAFT texts for the owner to approve. "Sent" means the inquiry was
// processed and sent to the customer (decided 28.11.2026); a reason for a
// rejection is not decided, so that text only states the status. Only product names from our catalog and
// quantities are listed; nothing typed by the customer and nothing about the
// company's status.
export function inquiryStatusMail(
  to: string,
  status: "sent" | "rejected",
  inquiryId: string,
  items: { name: string; quantity: number; polish: string | null; fibers: number | null; layout?: string | null }[],
  lang: Lang = "bg",
): Mail {
  const base = getEnv().APP_URL.replace(/\/$/, "");
  const url = `${base}${localePath(lang, `/account/inquiries/${inquiryId}`)}`;
  const line = (i: (typeof items)[number]) => {
    const choice = choiceText(i, lang);
    return lang === "en"
      ? `- ${i.name}${choice ? ` (${choice})` : ""}: ${i.quantity} pcs`
      : `- ${i.name}${choice ? ` (${choice})` : ""}: ${i.quantity} бр.`;
  };
  if (lang === "en") {
    return {
      to,
      subject: status === "sent" ? "Your inquiry has been processed and sent" : "Your inquiry has been rejected",
      text: [
        "Hello,",
        "",
        status === "sent"
          ? 'Your inquiry has been processed and sent to you. Its status is now "Sent".'
          : 'The status of your inquiry is now "Rejected".',
        "",
        "Products:",
        ...items.map(line),
        "",
        `Details: ${url}`,
        ...(status === "rejected" ? ["", "If you have a question, please contact us."] : []),
      ].join("\n"),
    };
  }
  return {
    to,
    subject: status === "sent" ? "Запитването ви е обработено и изпратено" : "Запитването ви е отхвърлено",
    text: [
      "Здравейте,",
      "",
      status === "sent"
        ? "Запитването ви е обработено и изпратено към вас. Статусът му е „Изпратена“."
        : "Статусът на вашето запитване е „Отхвърлена“.",
      "",
      "Продукти:",
      ...items.map(line),
      "",
      `Подробности: ${url}`,
      ...(status === "rejected" ? ["", "Ако имате въпрос, свържете се с нас."] : []),
    ].join("\n"),
  };
}

// Profile changes (decided 28.11.2026, D-22). DRAFT texts. They never contain
// the password, a name or anything typed by the customer; only fixed text,
// the confirmation link and, for admins, a link to the portal.

export function passwordChangedMail(to: string, lang: Lang = "bg"): Mail {
  if (lang === "en") {
    return {
      to,
      subject: "Your password was changed",
      text: [
        "Hello,",
        "",
        "The password of your account was just changed. Your other sessions were signed out.",
        "If it was not you, reset your password at once from the login page and contact us.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Паролата ви е сменена",
    text: [
      "Здравейте,",
      "",
      "Паролата на профила ви току-що беше сменена. Другите ви сесии са прекратени.",
      "Ако не сте вие, веднага възстановете паролата си от страницата за вход и се свържете с нас.",
    ].join("\n"),
  };
}

// To the NEW address: the login email changes only when this link is used.
export function emailChangeConfirmMail(to: string, token: string, hours: number, lang: Lang = "bg"): Mail {
  const url = link(localePath(lang, "/account/confirm-email"), token);
  if (lang === "en") {
    return {
      to,
      subject: "Confirm your new email address",
      text: [
        "Hello,",
        "",
        "A change of the login email of an account to this address was requested. To confirm it, open the link:",
        url,
        "",
        `The link is valid for ${hours} hours and can be used only once.`,
        "If you did not make this request, simply ignore this message.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Потвърдете новия си имейл адрес",
    text: [
      "Здравейте,",
      "",
      "Поискана е смяна на имейла за вход на профил към този адрес. За да я потвърдите, отворете връзката:",
      url,
      "",
      `Връзката важи ${hours} часа и може да се ползва само веднъж.`,
      "Ако не сте подавали заявка, просто игнорирайте това съобщение.",
    ].join("\n"),
  };
}

// To the OLD address, when the change is requested (stage "requested") and
// when it is confirmed (stage "done").
export function emailChangeNoticeMail(to: string, stage: "requested" | "done", lang: Lang = "bg"): Mail {
  if (lang === "en") {
    return {
      to,
      subject: stage === "requested" ? "A change of your login email was requested" : "Your login email was changed",
      text: [
        "Hello,",
        "",
        stage === "requested"
          ? "A change of the login email of your account was requested. Nothing changes until the new address is confirmed."
          : "The login email of your account was changed. From now on you log in with the new address.",
        "If it was not you, reset your password from the login page and contact us.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: stage === "requested" ? "Поискана е смяна на имейла ви за вход" : "Имейлът ви за вход е сменен",
    text: [
      "Здравейте,",
      "",
      stage === "requested"
        ? "Поискана е смяна на имейла за вход на профила ви. Нищо не се променя, докато новият адрес не бъде потвърден."
        : "Имейлът за вход на профила ви беше сменен. Оттук нататък влизате с новия адрес.",
      "Ако не сте вие, възстановете паролата си от страницата за вход и се свържете с нас.",
    ].join("\n"),
  };
}

export function companyChangeAdminMail(to: string): Mail {
  return {
    to,
    subject: "Заявка за промяна на фирма на профил",
    text: [
      "Здравейте,",
      "",
      "Клиент поиска промяна на данните на фирмата си. Профилът работи със старите данни, докато не прегледате заявката.",
      "",
      `Преглед: ${getEnv().APP_URL.replace(/\/$/, "")}/admin/registrations`,
    ].join("\n"),
  };
}

// To the customer when a request to change the company data is REJECTED
// (decided 28.11.2026; an approval sends nothing: the settings show it).
// DRAFT text with no company data in it.
export function companyChangeRejectedMail(to: string, lang: Lang = "bg"): Mail {
  if (lang === "en") {
    return {
      to,
      subject: "Your company change request was rejected",
      text: [
        "Hello,",
        "",
        "Your request to change the company details of your account was rejected. Your account keeps working with the previous details.",
        "If you have a question, please contact us.",
      ].join("\n"),
    };
  }
  return {
    to,
    subject: "Заявката ви за промяна на фирмата е отхвърлена",
    text: [
      "Здравейте,",
      "",
      "Заявката ви за промяна на данните на фирмата е отхвърлена. Профилът ви продължава да работи със старите данни.",
      "Ако имате въпрос, свържете се с нас.",
    ].join("\n"),
  };
}
