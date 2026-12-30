import type { Lang } from "./index";

// Text of the sign-in, registration, password and inquiry pages (bg and en),
// and the English of the messages the server returns from those forms. The
// pages exist at their own address in each language: /login and /en/login.

export type FormText = {
  wait: string;
  email: string;
  password: string;
  repeatPassword: string;
  fullName: string;
  login: {
    title: string;
    submit: string;
    forgot: string;
    noAccount: string;
    notices: Record<string, string>;
  };
  register: {
    title: string;
    step1: string;
    step2: string;
    next: string;
    country: string;
    companyName: string;
    back: string;
    submit: string;
    haveAccount: string;
    login: string;
  };
  forgot: { title: string; submit: string; back: string };
  reset: {
    title: string;
    newPassword: string;
    submit: string;
    invalidLink: string;
    requestNew: string;
  };
  verify: { title: string; invalid: string; press: string; submit: string };
  pending: { title: string; thanks: string; body: string; home: string };
  inquiry: {
    title: string;
    guestText: string;
    register: string;
    login: string;
    intro: string;
    products: string;
    empty: string;
    addProduct: string;
    choose: string;
    add: string;
    contact: string;
    contactName: string;
    phone: string;
    message: string;
    messageHint: string;
    submit: string;
    quantityLabel: string;
    remove: string;
    removeLabel: (name: string) => string;
    polish: string;
    layout: string;
    chooseShort: string;
    fibers: string;
    fibersRange: (min: number, max: number) => string;
  };
  sent: { title: string; text: string; products: string };
};

const bg: FormText = {
  wait: "Моля, изчакайте…",
  email: "Имейл",
  password: "Парола",
  repeatPassword: "Повторете паролата",
  fullName: "Име и фамилия",
  login: {
    title: "Вход",
    submit: "Вход",
    forgot: "Забравена парола",
    noAccount: "Нямате профил? Регистрация",
    notices: {
      "password-reset": "Паролата е сменена. Влезте с новата парола.",
      "email-verified": "Имейлът е потвърден. Можете да влезете.",
    },
  },
  register: {
    title: "Регистрация на фирма",
    step1: "Стъпка 1 от 2: вашите данни",
    step2: "Стъпка 2 от 2: данни за фирмата",
    next: "Напред",
    country: "Държава, в която е регистрирана фирмата",
    companyName: "Име на фирмата",
    back: "Назад",
    submit: "Регистрация",
    haveAccount: "Вече имате профил?",
    login: "Вход",
  },
  forgot: { title: "Забравена парола", submit: "Изпрати връзка", back: "Назад към входа" },
  reset: {
    title: "Нова парола",
    newPassword: "Нова парола",
    submit: "Смени паролата",
    invalidLink: "Връзката е невалидна или е изтекла.",
    requestNew: "Поискайте нова",
  },
  verify: {
    title: "Потвърждаване на имейл",
    invalid: "Връзката е невалидна или е изтекла.",
    press: "Натиснете бутона, за да потвърдите имейл адреса си.",
    submit: "Потвърди имейла",
  },
  pending: {
    title: "Профилът ви чака одобрение",
    thanks: "Благодарим ви! Имейлът ви е потвърден.",
    body: "Данните на фирмата ще бъдат прегледани от нашия екип. Ще получите имейл, когато прегледът приключи. След одобрението ще можете да влезете и да изпращате запитвания.",
    home: "Към началната страница",
  },
  inquiry: {
    title: "Запитване",
    guestText:
      "Запитването се изпраща от регистрирана фирма. Регистрирайте фирмата си, а после изберете продукти и изпратете запитване. Ако вече имате профил, влезте.",
    register: "Регистрирайте фирмата си",
    login: "Вход",
    intro: "Изберете продуктите, настройките им и бройките. Цената се договаря след запитването.",
    products: "Продукти",
    empty: "Списъкът е празен. Добавете продукт от каталога или от списъка по-долу.",
    addProduct: "Добави продукт",
    choose: "Изберете продукт…",
    add: "Добави",
    contact: "Контактно лице",
    contactName: "Име и фамилия",
    phone: "Телефон",
    message: "Съобщение (по желание)",
    messageHint: "Например срок или друга информация за поръчката.",
    submit: "Изпрати запитването",
    quantityLabel: "Бройки",
    remove: "Махни",
    removeLabel: (name) => `Махни ${name}`,
    polish: "Полиране и влакно",
    layout: "Вариант (подредба и цветови код)",
    chooseShort: "Изберете…",
    fibers: "Брой влакна",
    fibersRange: (min, max) => `От ${min} (стандартна конфигурация) до ${max}.`,
  },
  sent: {
    title: "Запитването е изпратено",
    text: "Благодарим ви. Получихме запитването ви и ще се свържем с вас.",
    products: "Към продуктите",
  },
};

const en: FormText = {
  wait: "Please wait…",
  email: "Email",
  password: "Password",
  repeatPassword: "Repeat the password",
  fullName: "First and last name",
  login: {
    title: "Log in",
    submit: "Log in",
    forgot: "Forgot your password?",
    noAccount: "No account yet? Register",
    notices: {
      "password-reset": "Your password has been changed. Log in with the new password.",
      "email-verified": "Your email is confirmed. You can log in now.",
    },
  },
  register: {
    title: "Register your company",
    step1: "Step 1 of 2: your details",
    step2: "Step 2 of 2: company details",
    next: "Next",
    country: "Country where the company is registered",
    companyName: "Company name",
    back: "Back",
    submit: "Register",
    haveAccount: "Already have an account?",
    login: "Log in",
  },
  forgot: { title: "Forgot your password?", submit: "Send the link", back: "Back to log in" },
  reset: {
    title: "New password",
    newPassword: "New password",
    submit: "Change the password",
    invalidLink: "The link is invalid or has expired.",
    requestNew: "Request a new one",
  },
  verify: {
    title: "Confirm your email",
    invalid: "The link is invalid or has expired.",
    press: "Press the button to confirm your email address.",
    submit: "Confirm the email",
  },
  pending: {
    title: "Your account is waiting for approval",
    thanks: "Thank you! Your email is confirmed.",
    body: "Our team will review your company details. You will receive an email when the review is finished. After approval you will be able to log in and send inquiries.",
    home: "Go to the home page",
  },
  inquiry: {
    title: "Inquiry",
    guestText:
      "An inquiry is sent by a registered company. Register your company, then choose products and send an inquiry. If you already have an account, log in.",
    register: "Register your company",
    login: "Log in",
    intro: "Choose the products, their settings and the quantities. The price is agreed after the inquiry.",
    products: "Products",
    empty: "The list is empty. Add a product from the catalogue or from the list below.",
    addProduct: "Add a product",
    choose: "Choose a product…",
    add: "Add",
    contact: "Contact person",
    contactName: "First and last name",
    phone: "Phone",
    message: "Message (optional)",
    messageHint: "For example a deadline or other information about the order.",
    submit: "Send the inquiry",
    quantityLabel: "Units",
    remove: "Remove",
    removeLabel: (name) => `Remove ${name}`,
    polish: "Polish and fiber",
    layout: "Variant (assignment and color code)",
    chooseShort: "Choose…",
    fibers: "Number of fibers",
    fibersRange: (min, max) => `From ${min} (standard configuration) to ${max}.`,
  },
  sent: {
    title: "Your inquiry has been sent",
    text: "Thank you. We have received your inquiry and will contact you.",
    products: "Go to the products",
  },
};

const texts: Record<Lang, FormText> = { bg, en };

export function getFormText(lang: Lang): FormText {
  return texts[lang];
}

// The language a form was shown in (a hidden field of the form). Anything
// else is Bulgarian.
export function readLang(formData: FormData): Lang {
  return formData.get("lang") === "en" ? "en" : "bg";
}

// English of every message the server returns from these forms. Keyed by the
// Bulgarian text, which is what the server code writes.
const EN_MESSAGES: Record<string, string> = {
  "Твърде много опити. Моля, опитайте отново по-късно.": "Too many attempts. Please try again later.",
  "Не успяхме да потвърдим, че не сте робот. Опитайте отново.": "We could not confirm that you are not a robot. Please try again.",
  "Потвърдете, че не сте робот, и опитайте отново.": "Confirm that you are not a robot and try again.",
  "Моля, проверете въведените данни.": "Please check the data you entered.",
  "Възникна грешка. Моля, опитайте отново.": "Something went wrong. Please try again.",
  "Невалиден имейл адрес.": "Invalid email address.",
  "Въведете име и фамилия.": "Enter your first and last name.",
  "Името е твърде дълго.": "The name is too long.",
  "Името съдържа невалидни знаци.": "The name contains invalid characters.",
  "Въведете името на фирмата.": "Enter the company name.",
  "Името на фирмата е твърде дълго.": "The company name is too long.",
  "Паролата е твърде дълга.": "The password is too long.",
  "Паролата трябва да е поне 8 знака, с главни и малки букви и поне една цифра.":
    "The password must be at least 8 characters, with upper and lower case letters and at least one digit.",
  "Тази парола е твърде лесна за налучкване. Изберете друга.": "This password is too easy to guess. Choose another one.",
  "Невалиден имейл или парола.": "Invalid email or password.",
  "Профилът ви още не е потвърден. Отворете връзката от имейла за потвърждение.":
    "Your account is not confirmed yet. Open the link in the confirmation email.",
  "Профилът ви чака одобрение от нашия екип. Ще можете да влезете след одобрението.":
    "Your account is waiting for approval by our team. You will be able to log in after it is approved.",
  "Регистрацията ви не е одобрена. Свържете се с нас.": "Your registration was not approved. Please contact us.",
  "Профилът е блокиран. Свържете се с нас.": "The account is blocked. Please contact us.",
  "Паролите не съвпадат.": "The passwords do not match.",
  "Изберете държава.": "Choose a country.",
  "Не намерихме фирма с този ЕИК в регистъра. Проверете номера.":
    "We did not find a company with this EIK in the register. Check the number.",
  "Ако данните са верни, изпратихме имейл с връзка за потвърждение. Проверете пощата си.":
    "If the details are correct, we have sent an email with a confirmation link. Check your inbox.",
  "Ако за този имейл има профил, изпратихме връзка за смяна на паролата. Проверете пощата си.":
    "If there is an account for this email, we have sent a link to change the password. Check your inbox.",
  "Връзката е невалидна или е изтекла. Поискайте нова.": "The link is invalid or has expired. Request a new one.",
  "Връзката е невалидна или е изтекла.": "The link is invalid or has expired.",
  "Въведете име на контактното лице (поне 2 знака).": "Enter the name of the contact person (at least 2 characters).",
  "Телефонът е твърде дълъг.": "The phone number is too long.",
  "Въведете телефон (цифри, по желание с + в началото).": "Enter a phone number (digits, optionally with + at the start).",
  "Съобщението е твърде дълго (до 2000 знака).": "The message is too long (up to 2000 characters).",
  "Съобщението съдържа невалидни знаци.": "The message contains invalid characters.",
  "Изберете полиране, брой влакна и вариант за всеки продукт от предложените възможности.":
    "Choose the polish, the number of fibers and the variant for each product from the options offered.",
  "Някой от продуктите вече не е наличен. Махнете го от списъка и опитайте отново.":
    "One of the products is no longer available. Remove it from the list and try again.",
};

// "100 000" (Bulgarian grouping) as English readers write it: "100,000".
const enNumber = (n: string) => n.replace(/[\s\u00a0\u202f]+/g, ",");

// Messages that carry a number.
const EN_PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^Добавете поне един продукт, с количество от 1 до (.+) бройки\.$/,
    (m) => `Add at least one product, with a quantity from 1 to ${enNumber(m[1])} units.`,
  ],
  [
    /^Един продукт с едни и същи настройки може да е до (.+) бройки общо\.$/,
    (m) => `One product with the same settings can be up to ${enNumber(m[1])} units in total.`,
  ],
];

// The text a visitor reads. Bulgarian stays as it is; English is looked up.
// A message that has no English version is returned as written (it stays
// readable); a test checks the messages of every form.
export function translateMessage(lang: Lang, text: string): string {
  if (lang !== "en") return text;
  const exact = EN_MESSAGES[text];
  if (exact) return exact;
  for (const [pattern, build] of EN_PATTERNS) {
    const m = text.match(pattern);
    if (m) return build(m);
  }
  return text;
}

type StateLike = { message?: string; fieldErrors?: Record<string, string> };

// A form state with its messages in the language of the form.
export function localizeState<T extends StateLike>(lang: Lang, state: T): T {
  if (lang !== "en") return state;
  return {
    ...state,
    ...(state.message ? { message: translateMessage(lang, state.message) } : {}),
    ...(state.fieldErrors
      ? {
          fieldErrors: Object.fromEntries(
            Object.entries(state.fieldErrors).map(([k, v]) => [k, translateMessage(lang, v)]),
          ),
        }
      : {}),
  };
}

export const MESSAGE_KEYS_FOR_TESTS = Object.keys(EN_MESSAGES);
