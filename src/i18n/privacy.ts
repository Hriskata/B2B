// DRAFT privacy policy (D-40). Sources: Regulation (EU) 2016/679 (arts. 6, 12,
// 13, 15-18, 20, 21, 77), ЗЗЛД art. 38, and what the code of this site does.
// Not reviewed by a lawyer. When the site starts collecting, sending or
// keeping something new, this text must be updated with it.
import type { Lang } from "./index";

// A string is a paragraph, an array is a list, "pending" is something that
// still waits for the owner or the lawyer.
export type PrivacyBlock = string | string[] | { pending: string };
export type PrivacySection = { title: string; blocks: PrivacyBlock[] };

type Operator = {
  legalName: string | null;
  eik: string | null;
  address: string | null;
  email: string | null;
};

export function privacyText(
  lang: Lang,
  operator: Operator,
): { note: string; updated: string; sections: PrivacySection[] } {
  return lang === "bg" ? bg(operator) : en(operator);
}

function bg(o: Operator) {
  const email = o.email ?? "ЧАКА ДАННИ";
  return {
    note: "ЧЕРНОВА: текстът не е прегледан от юрист и още не е официалната политика на сайта.",
    updated: "Чернова от 30.12.2026 г.",
    sections: [
      {
        title: "1. Кой отговаря за данните",
        blocks: [
          "Администратор на личните данни по Регламент (ЕС) 2016/679 (GDPR) е дружеството, което стопанисва сайта ODFFiber.",
          [
            `Наименование: ${o.legalName ?? "ЧАКА ДАННИ"}`,
            `ЕИК: ${o.eik ?? "ЧАКА ДАННИ"}`,
            `Адрес: ${o.address ?? "ЧАКА ДАННИ"}`,
            `Имейл за въпроси и искания: ${email}`,
          ],
          { pending: "Дали дружеството има длъжностно лице по защита на данните и как се свързвате с него." },
        ],
      },
      {
        title: "2. Какви данни обработваме, защо и на какво основание",
        blocks: [
          "Сайтът е за фирми. Каталогът се разглежда без регистрация. Лични данни са данните на хората, които действат от името на фирма, и данните на едноличен търговец.",
          "Регистрация и профил: име и фамилия, имейл, парола (пазим само нейн необратим хеш, не самата парола), държава, име и номер на фирмата, телефон (ако го добавите), езикът на заявките ви и състоянието на профила. Цел: да създадем и поддържаме профила и да преценим дали регистрацията е на фирма.",
          "Проверка на фирмата (за България): изпращаме ЕИК към търговски регистър чрез доставчик и получаваме дали фирмата съществува, състоянието и името ѝ. Името на едноличен търговец съдържа лични данни.",
          "Промени в профила: новият имейл за вход, докато не го потвърдите, и заявките за смяна на фирмата със старите и новите ѝ данни. Цел: да извършим промяната, която сте поискали.",
          "Журнал на действията на администраторите: при решения за регистрация или профил в него се записват имейлът и името и номерът на фирмата. Цел: да се знае кой какво е променил.",
          "Запитвания и кореспонденция: име и телефон на лицето за контакт, съобщението, избраните модели и бройки, статусът и неговата история, писмата, които ви пращаме по запитването. Цел: да отговорим, да подготвим оферта и да изпълним заявката.",
          "Сигурност: IP адрес и имейл в броячи за ограничаване на опитите за вход, регистрация и нова парола; данни за сесията; проверка срещу роботи. Цел: защита на профилите и на сайта.",
          "Основания:",
          [
            "чл. 6, параграф 1, буква б): когато вие сте страна по договора (например като едноличен търговец), за регистрацията, запитването и предприемането на стъпки преди сключване на договор;",
            "чл. 6, параграф 1, буква е): когато действате като представител на фирма, легитимен интерес да водим деловата кореспонденция с нея, да проверим, че съществува, и да пазим сайта и профилите от злоупотреби;",
            "чл. 6, параграф 1, буква а): съгласие, само за статистиката с Google Analytics.",
          ],
          { pending: "Юристът потвърждава основанията и дали има законови задължения (чл. 6, параграф 1, буква в)), например счетоводни." },
        ],
      },
      {
        title: "3. Задължително ли е да дадете данните",
        blocks: [
          "Данните в регистрацията и в запитването, отбелязани като задължителни, са нужни, за да се създаде профил и да ви изпратим оферта. Без тях не можете да се регистрирате или да изпратите запитване. За разглеждане на каталога не са нужни.",
        ],
      },
      {
        title: "4. Кой получава данните",
        blocks: [
          "Достъп имат администраторите на сайта. Освен тях данни получават:",
          [
            "доставчикът на проверката в търговския регистър (companybook.bg): ЕИК на фирмата;",
            "Cloudflare (услугата Turnstile, защита срещу роботи): IP адрес и техническа проверка на браузъра при формите, които я ползват;",
            "Google (Google Analytics): само ако сте приели статистическите бисквитки;",
            "доставчиците на хостинг и на електронна поща.",
          ],
          { pending: "Кои са доставчиците на хостинг и поща, в коя държава обработват данните, и на какво основание се предават данни извън Европейското икономическо пространство (включително към Cloudflare и Google)." },
        ],
      },
      {
        title: "5. Колко време пазим данните",
        blocks: [
          [
            "Сесия за вход: до 7 дни или до изход.",
            "Връзка за потвърждение на имейл: важи 24 часа; за смяна на имейл: 24 часа; за нова парола: 60 минути. Използваните и изтекли връзки се премахват при периодично почистване след още 7 дни, а с тях и непотвърденият нов имейл.",
            "Броячи на опити (с IP адрес или имейл): прозорецът им е до 1 час, след което се изтриват при почистване.",
            "Отговор от търговския регистър, пазен за повторна проверка: ползва се до 24 часа и се изтрива при следващото дневно почистване. Състоянието и името на фирмата остават към записа ѝ.",
            "Избор за бисквитките: 180 дни.",
          ],
          { pending: "Срокът за профилите, заявките за смяна на фирма, запитванията, писмата и журнала на действията на администраторите (или критериите, по които се определя)." },
        ],
      },
      {
        title: "6. Бисквитки и статистика",
        blocks: [
          "Необходимите бисквитки служат за входа и за да се запомни изборът ви. Google Analytics се зарежда само след като натиснете „Приемам“. Можете да оттеглите съгласието по всяко време от „Настройки на бисквитките“ в долната част на сайта; това не засяга обработването преди оттеглянето. Подробният списък е в Политиката за бисквитки.",
        ],
      },
      {
        title: "7. Автоматизирани решения",
        blocks: [
          "При регистрация на българска фирма системата проверява ЕИК в регистъра. Когато регистърът даде сигурен отговор, че фирмата съществува, профилът се одобрява автоматично след потвърждение на имейла, а когато сигурно не съществува, регистрацията не се приема. Когато проверката не даде сигурен отговор, и за фирми от други държави, решава човек. Ако смятате, че решение за вас е грешно, пишете ни и човек ще го прегледа.",
          { pending: "Юристът преценява дали това е решение по чл. 22 от GDPR." },
        ],
      },
      {
        title: "8. Вашите права",
        blocks: [
          "Имате право:",
          [
            "на достъп до данните си и копие от тях (чл. 15);",
            "на коригиране на неточни и допълване на непълни данни (чл. 16); част от тях можете да смените сами в профила си;",
            "на изтриване в случаите по чл. 17;",
            "на ограничаване на обработването в случаите по чл. 18;",
            "на преносимост на данните, които сте ни дали (чл. 20);",
            "да оттеглите съгласие по всяко време (чл. 7, параграф 3).",
          ],
          `Искането изпратете на ${email}. Отговаряме без ненужно забавяне и най-късно в срок от един месец. При сложни или многобройни искания срокът може да се удължи с още два месеца, за което ще ви уведомим в първия месец. Отговорът е безплатен, освен при явно неоснователни или прекомерни искания.`,
        ],
      },
      {
        title: "9. Право на възражение",
        blocks: [
          "По всяко време и на основания, свързани с вашата конкретна ситуация, можете да възразите срещу обработване, което се основава на легитимен интерес (чл. 21). Спираме го, освен ако не докажем убедителни законови основания, които имат предимство, или то е нужно за правни претенции.",
        ],
      },
      {
        title: "10. Жалба",
        blocks: [
          "Можете да подадете жалба до Комисията за защита на личните данни: София 1592, бул. „Проф. Цветан Лазаров“ № 2, cpdp.bg. Срокът по чл. 38 от Закона за защита на личните данни е 6 месеца от узнаване на нарушението, но не по-късно от две години от извършването му.",
          "Ако живеете или работите в друга държава от ЕС, можете да се обърнете и към надзорния орган там (чл. 77 от GDPR). Имате и право на защита по съдебен ред.",
        ],
      },
      {
        title: "11. Как пазим данните",
        blocks: [
          [
            "паролите се пазят само като необратим хеш;",
            "администраторите влизат с двуфакторна защита и имат различни права;",
            "опитите за вход, регистрация и нова парола са ограничени;",
            "сесиите изтичат сами;",
            "действията на администраторите се записват в журнал.",
          ],
        ],
      },
      {
        title: "12. Промени в политиката",
        blocks: [
          "Когато променим какви данни събираме или как ги ползваме, обновяваме тази страница и датата ѝ.",
        ],
      },
    ] as PrivacySection[],
  };
}

function en(o: Operator) {
  const email = o.email ?? "DATA PENDING";
  return {
    note: "DRAFT: this text has not been reviewed by a lawyer and is not yet the official policy of the site.",
    updated: "Draft of 30 December 2026.",
    sections: [
      {
        title: "1. Who is responsible for your data",
        blocks: [
          "The controller of personal data under Regulation (EU) 2016/679 (GDPR) is the company that runs the ODFFiber site.",
          [
            `Legal name: ${o.legalName ?? "DATA PENDING"}`,
            `Company number (EIK): ${o.eik ?? "DATA PENDING"}`,
            `Address: ${o.address ?? "DATA PENDING"}`,
            `Email for questions and requests: ${email}`,
          ],
          { pending: "Whether the company has a data protection officer and how to reach them." },
        ],
      },
      {
        title: "2. What we process, why and on what basis",
        blocks: [
          "The site is for companies. The catalog can be read without registration. Personal data here means data of people acting for a company, and data of sole traders.",
          "Registration and profile: name, email, password (we keep only an irreversible hash, not the password), country, company name and number, phone (if you add it), the language of your requests and the state of the profile. Purpose: to create and keep the profile and to check that the registration is for a company.",
          "Company check (Bulgaria): we send the company number (EIK) to the trade register through a provider and receive whether the company exists, its status and its name. The name of a sole trader contains personal data.",
          "Profile changes: a new sign-in email until you confirm it, and requests to change the company with its old and new data. Purpose: to make the change you asked for.",
          "Journal of administrator actions: decisions about a registration or a profile record the email and the company name and number there. Purpose: to know who changed what.",
          "Inquiries and correspondence: name and phone of the contact person, the message, the chosen models and quantities, the status and its history, the letters we send you about the inquiry. Purpose: to answer, to prepare an offer and to fulfil the request.",
          "Security: IP address and email in counters that limit sign-in, registration and password reset attempts; session data; a check against bots. Purpose: to protect the profiles and the site.",
          "Legal bases:",
          [
            "Article 6(1)(b): where you are yourself a party to the contract (for example as a sole trader), for registration, inquiries and steps before entering into a contract;",
            "Article 6(1)(f): where you act for a company, our legitimate interest in business correspondence with it, in checking that it exists, and in protecting the site and the profiles against abuse;",
            "Article 6(1)(a): consent, only for statistics with Google Analytics.",
          ],
          { pending: "The lawyer confirms the bases and whether there are legal obligations (Article 6(1)(c)), for example accounting." },
        ],
      },
      {
        title: "3. Do you have to provide the data",
        blocks: [
          "The fields marked as required in registration and in the inquiry are needed to create a profile and to send you an offer. Without them you cannot register or send an inquiry. Reading the catalog needs no data from you.",
        ],
      },
      {
        title: "4. Who receives the data",
        blocks: [
          "The administrators of the site have access. In addition, data goes to:",
          [
            "the provider of the trade register check (companybook.bg): the company number;",
            "Cloudflare (Turnstile, protection against bots): IP address and a technical check of the browser on forms that use it;",
            "Google (Google Analytics): only if you accepted statistics cookies;",
            "the hosting and email providers.",
          ],
          { pending: "Which hosting and email providers are used, in which country they process data, and on what basis data is transferred outside the European Economic Area (including to Cloudflare and Google)." },
        ],
      },
      {
        title: "5. How long we keep the data",
        blocks: [
          [
            "Sign-in session: up to 7 days or until you sign out.",
            "Email confirmation link: valid for 24 hours; email change link: 24 hours; password reset link: 60 minutes. Used and expired links are removed by a periodic cleanup 7 days later, together with an unconfirmed new email.",
            "Attempt counters (with IP address or email): their window is at most 1 hour, after which the cleanup deletes them.",
            "Trade register answer kept for a repeated check: used for up to 24 hours, then deleted at the next daily cleanup. The status and name of the company stay with its record.",
            "Cookie choice: 180 days.",
          ],
          { pending: "The period for profiles, company change requests, inquiries, letters and the journal of administrator actions (or the criteria used to set it)." },
        ],
      },
      {
        title: "6. Cookies and statistics",
        blocks: [
          "Necessary cookies serve the sign-in and remember your choice. Google Analytics loads only after you press “Accept”. You can withdraw consent at any time from “Cookie settings” at the bottom of the site; this does not affect processing before the withdrawal. The full list is in the Cookie policy.",
        ],
      },
      {
        title: "7. Automated decisions",
        blocks: [
          "When a Bulgarian company registers, the system checks its number in the register. When the register clearly answers that the company exists, the profile is approved automatically after the email is confirmed, and when it clearly does not exist, the registration is not accepted. When the check gives no certain answer, and for companies from other countries, a person decides. If you think a decision about you is wrong, write to us and a person will review it.",
          { pending: "The lawyer assesses whether this is a decision under Article 22 GDPR." },
        ],
      },
      {
        title: "8. Your rights",
        blocks: [
          "You have the right:",
          [
            "to access your data and get a copy of it (Article 15);",
            "to have inaccurate data corrected and incomplete data completed (Article 16); you can change some of it yourself in your profile;",
            "to erasure in the cases of Article 17;",
            "to restriction of processing in the cases of Article 18;",
            "to portability of the data you gave us (Article 20);",
            "to withdraw consent at any time (Article 7(3)).",
          ],
          `Send your request to ${email}. We answer without undue delay and at the latest within one month. For complex or numerous requests the period may be extended by two more months, and we will tell you within the first month. The answer is free of charge, except for manifestly unfounded or excessive requests.`,
        ],
      },
      {
        title: "9. Right to object",
        blocks: [
          "At any time, on grounds relating to your particular situation, you may object to processing based on legitimate interest (Article 21). We stop it unless we show compelling legitimate grounds that override yours, or it is needed for legal claims.",
        ],
      },
      {
        title: "10. Complaints",
        blocks: [
          "You may complain to the Bulgarian Commission for Personal Data Protection: 2 Prof. Tsvetan Lazarov Blvd., 1592 Sofia, cpdp.bg. Under Article 38 of the Personal Data Protection Act the period is 6 months from learning of the infringement, and no later than two years after it.",
          "If you live or work in another EU country, you may also contact the supervisory authority there (Article 77 GDPR). You also have the right to a judicial remedy.",
        ],
      },
      {
        title: "11. How we protect the data",
        blocks: [
          [
            "passwords are kept only as an irreversible hash;",
            "administrators sign in with two-factor protection and have different rights;",
            "sign-in, registration and password reset attempts are limited;",
            "sessions expire on their own;",
            "the actions of administrators are recorded in a journal.",
          ],
        ],
      },
      {
        title: "12. Changes to this policy",
        blocks: [
          "When we change what data we collect or how we use it, we update this page and its date.",
        ],
      },
    ] as PrivacySection[],
  };
}

// Text above the cookie table on /cookies (D-40). The table itself is in the
// language dictionaries.
export function cookieIntro(lang: Lang, email: string | null): { note: string; updated: string; blocks: string[] } {
  if (lang === "bg") {
    return {
      note: "ЧЕРНОВА: текстът не е прегледан от юрист и още не е официалната политика на сайта.",
      updated: "Чернова от 30.12.2026 г.",
      blocks: [
        "Бисквитките са малки файлове, които сайтът записва в браузъра ви. Освен тях един списък се пази в локалното хранилище на браузъра; той също е описан по-долу.",
        "Строго необходимите записи са нужни, за да работи услугата, която сами поискате (например вход), и за тях не се иска съгласие. Статистическите се зареждат само след като натиснете „Приемам“; можете и да откажете.",
        "Избора си можете да промените или да оттеглите по всяко време от „Настройки на бисквитките“ в долната част на сайта. Можете и да изтриете или блокирате бисквитките от настройките на браузъра си: тогава ще бъдете попитани отново, а без необходимите бисквитки няма да можете да влезете в профила си.",
        `Въпроси: ${email ?? "ЧАКА ДАННИ"}. Как обработваме личните данни е описано в Политиката за поверителност.`,
      ],
    };
  }
  return {
    note: "DRAFT: this text has not been reviewed by a lawyer and is not yet the official policy of the site.",
    updated: "Draft of 30 December 2026.",
    blocks: [
      "Cookies are small files that the site stores in your browser. Besides them, one list is kept in the local storage of the browser; it is described below too.",
      "Strictly necessary entries are needed to provide a service you ask for yourself (for example signing in), so no consent is asked for them. Statistics load only after you press “Accept”; you can also decline.",
      "You can change or withdraw your choice at any time from “Cookie settings” at the bottom of the site. You can also delete or block cookies in your browser settings: you will then be asked again, and without the necessary cookies you cannot sign in to your profile.",
      `Questions: ${email ?? "DATA PENDING"}. How we process personal data is described in the Privacy policy.`,
    ],
  };
}
