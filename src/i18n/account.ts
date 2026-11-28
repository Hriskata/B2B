import type { Lang } from "./index";
import type { InquiryStatus } from "@/lib/inquiry-status";

// Text of the customer's own pages (/account and /en/account): their
// inquiries and their status. DRAFT texts for the owner to approve. Written
// separately in each language, not translated line by line.

export type SettingsText = {
  nav: string;
  title: string;
  wait: string;
  save: string;
  profileTitle: string;
  fullName: string;
  phone: string;
  phoneHint: string;
  profileSaved: string;
  emailTitle: string;
  currentEmail: string;
  newEmail: string;
  currentPassword: string;
  emailSubmit: string;
  emailRequested: string;
  emailSame: string;
  emailPending: string;
  emailCancel: string;
  passwordTitle: string;
  newPassword: string;
  repeatPassword: string;
  passwordSubmit: string;
  passwordChanged: string;
  companyTitle: string;
  companyIntro: string;
  country: string;
  companyName: string;
  companySubmit: string;
  companyRequested: string;
  companyNoChange: string;
  companyNotFound: string;
  requestPending: string;
  requestApproved: string;
  requestRejected: string;
  signOutTitle: string;
  signOutText: string;
  signOutButton: string;
  wrongPassword: string;
  passwordsDiffer: string;
  rateLimited: string;
  invalid: string;
  chooseCountry: string;
  confirmTitle: string;
  confirmText: string;
  confirmButton: string;
  confirmDone: string;
  confirmInvalid: string;
  login: string;
};

export type AccountText = {
  settings: SettingsText;
  title: string;
  hello: string;
  company: string;
  navOverview: string;
  navInquiries: string;
  recent: string;
  allInquiries: string;
  newInquiry: string;
  noInquiries: string;
  inquiriesTitle: string;
  inquiryTitle: string;
  back: string;
  statusLabel: string;
  statusSince: string;
  products: string;
  pieces: string;
  contactPerson: string;
  phone: string;
  message: string;
  history: string;
  statuses: Record<InquiryStatus, string>;
  statusHelp: Record<InquiryStatus, string>;
};

const bg: AccountText = {
  title: "Моят профил",
  hello: "Здравейте",
  company: "Фирма",
  navOverview: "Преглед",
  navInquiries: "Запитвания",
  recent: "Последни запитвания",
  allInquiries: "Всички запитвания",
  newInquiry: "Ново запитване",
  noInquiries: "Все още нямате изпратени запитвания.",
  inquiriesTitle: "Моите запитвания",
  inquiryTitle: "Запитване",
  back: "Към запитванията",
  statusLabel: "Статус",
  statusSince: "от",
  products: "Продукти",
  pieces: "бр.",
  contactPerson: "Контактно лице",
  phone: "Телефон",
  message: "Съобщение",
  history: "История на статуса",
  settings: {
    nav: "Настройки",
    title: "Настройки на профила",
    wait: "Моля, изчакайте…",
    save: "Запази",
    profileTitle: "Лични данни",
    fullName: "Име и фамилия",
    phone: "Телефон",
    phoneHint: "По желание. Цифри, по желание с + в началото.",
    profileSaved: "Данните са запазени.",
    emailTitle: "Имейл за вход",
    currentEmail: "Сегашен имейл",
    newEmail: "Нов имейл",
    currentPassword: "Сегашна парола",
    emailSubmit: "Смени имейла",
    emailRequested:
      "Ако адресът е свободен, изпратихме връзка за потвърждение на него. Имейлът за вход се сменя след потвърждението.",
    emailSame: "Това вече е имейлът на профила ви.",
    emailPending: "Чака потвърждение на адрес",
    emailCancel: "Откажи смяната",
    passwordTitle: "Парола",
    newPassword: "Нова парола",
    repeatPassword: "Повторете новата парола",
    passwordSubmit: "Смени паролата",
    passwordChanged: "Паролата е сменена. Другите ви сесии са прекратени.",
    companyTitle: "Фирма",
    companyIntro:
      "Ако данните на фирмата ви са променени, изпратете новите. Докато ги прегледаме, профилът ви работи със старите данни.",
    country: "Държава",
    companyName: "Име на фирмата",
    companySubmit: "Изпрати за преглед",
    companyRequested: "Заявката е изпратена. Ще я прегледаме; дотогава профилът ви работи със старите данни.",
    companyNoChange: "Данните са същите като сегашните.",
    companyNotFound: "Не намерихме фирма с този номер в регистъра. Проверете номера.",
    requestPending: "Чака преглед",
    requestApproved: "Одобрена",
    requestRejected: "Отхвърлена",
    signOutTitle: "Сесии",
    signOutText: "Излизане от профила на всички устройства, включително това.",
    signOutButton: "Изход от всички устройства",
    wrongPassword: "Сегашната парола не е вярна.",
    passwordsDiffer: "Паролите не съвпадат.",
    rateLimited: "Твърде много опити. Моля, опитайте отново по-късно.",
    invalid: "Моля, проверете въведените данни.",
    chooseCountry: "Изберете държава.",
    confirmTitle: "Потвърдете новия имейл",
    confirmText: "Натиснете бутона, за да смените имейла за вход на профила си.",
    confirmButton: "Потвърди имейла",
    confirmDone: "Имейлът е сменен. Влезте с новия адрес.",
    confirmInvalid: "Връзката е невалидна или е изтекла. Поискайте смяната отново от настройките на профила.",
    login: "Вход",
  },
  statuses: {
    received: "Получено",
    confirmed: "Потвърдена",
    sent: "Изпратена",
    rejected: "Отхвърлена",
  },
  statusHelp: {
    received: "Получихме запитването ви. Ще се свържем с вас.",
    confirmed: "Потвърдихме запитването ви и работим по него.",
    sent: "Запитването ви е обработено и изпратено към вас.",
    rejected: "Запитването ви е отхвърлено. Ако имате въпрос, свържете се с нас.",
  },
};

const en: AccountText = {
  title: "My account",
  hello: "Hello",
  company: "Company",
  navOverview: "Overview",
  navInquiries: "Inquiries",
  recent: "Recent inquiries",
  allInquiries: "All inquiries",
  newInquiry: "New inquiry",
  noInquiries: "You have not sent any inquiries yet.",
  inquiriesTitle: "My inquiries",
  inquiryTitle: "Inquiry",
  back: "Back to inquiries",
  statusLabel: "Status",
  statusSince: "since",
  products: "Products",
  pieces: "pcs",
  contactPerson: "Contact person",
  phone: "Phone",
  message: "Message",
  history: "Status history",
  settings: {
    nav: "Settings",
    title: "Account settings",
    wait: "Please wait…",
    save: "Save",
    profileTitle: "Personal details",
    fullName: "Full name",
    phone: "Phone",
    phoneHint: "Optional. Digits, optionally starting with +.",
    profileSaved: "Your details were saved.",
    emailTitle: "Login email",
    currentEmail: "Current email",
    newEmail: "New email",
    currentPassword: "Current password",
    emailSubmit: "Change email",
    emailRequested:
      "If the address is available, we sent a confirmation link to it. Your login email changes after you confirm.",
    emailSame: "This is already the email of your account.",
    emailPending: "Waiting for confirmation of",
    emailCancel: "Cancel the change",
    passwordTitle: "Password",
    newPassword: "New password",
    repeatPassword: "Repeat the new password",
    passwordSubmit: "Change password",
    passwordChanged: "Your password was changed. Your other sessions were signed out.",
    companyTitle: "Company",
    companyIntro:
      "If your company details have changed, send the new ones. Until we review them, your account keeps working with the old details.",
    country: "Country",
    companyName: "Company name",
    companySubmit: "Send for review",
    companyRequested: "The request was sent. We will review it; until then your account works with the old details.",
    companyNoChange: "The details are the same as the current ones.",
    companyNotFound: "We could not find a company with this number in the register. Please check the number.",
    requestPending: "Waiting for review",
    requestApproved: "Approved",
    requestRejected: "Rejected",
    signOutTitle: "Sessions",
    signOutText: "Sign out of your account on all devices, including this one.",
    signOutButton: "Sign out everywhere",
    wrongPassword: "The current password is not correct.",
    passwordsDiffer: "The passwords do not match.",
    rateLimited: "Too many attempts. Please try again later.",
    invalid: "Please check the details you entered.",
    chooseCountry: "Choose a country.",
    confirmTitle: "Confirm your new email",
    confirmText: "Press the button to change the login email of your account.",
    confirmButton: "Confirm email",
    confirmDone: "Your email was changed. Log in with the new address.",
    confirmInvalid: "The link is invalid or has expired. Ask for the change again in your account settings.",
    login: "Log in",
  },
  statuses: {
    received: "Received",
    confirmed: "Confirmed",
    sent: "Sent",
    rejected: "Rejected",
  },
  statusHelp: {
    received: "We have received your inquiry. We will contact you.",
    confirmed: "We have confirmed your inquiry and are working on it.",
    sent: "Your inquiry has been processed and sent to you.",
    rejected: "Your inquiry has been rejected. If you have a question, please contact us.",
  },
};

export function getAccountText(lang: Lang): AccountText {
  return lang === "en" ? en : bg;
}
