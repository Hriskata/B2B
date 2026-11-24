import Link from "next/link";
import { getDict, localePath, type Lang } from "@/i18n";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current";
import { SITE } from "@/lib/site";
import { CookieSettingsButton } from "./consent-manager";

// TEMPORARY contact details for the footer layout only. They are not real and
// are not the operator data in src/lib/site.ts (which stays null until the
// owner gives it). Replace with SITE.operator values when they arrive.
const TEMP_CONTACT = {
  phone: "+359 888 000 000",
  email: "office@example.com",
  address: { bg: "гр. София, ул. Примерна 1", en: "1 Example St., Sofia, Bulgaria" },
};

const COLUMN_TITLE = "mb-4 text-sm font-semibold uppercase tracking-wide";
const LINK = "text-secondary transition-colors hover:text-ember-300";

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDict(lang).footer;
  // Real data only when ALL of it is given; otherwise the temporary set, so a
  // real email is never shown next to a made-up phone.
  const { phone: p, email: e, address: a } = SITE.operator;
  const isTemp = !p || !e || !a;
  const phone = isTemp ? TEMP_CONTACT.phone : p;
  const email = isTemp ? TEMP_CONTACT.email : e;
  const address = isTemp ? TEMP_CONTACT.address[lang] : a;

  const columns: { title: string; links: [string, string][] }[] = [
    {
      title: t.colProducts,
      links: [
        ["/products", t.allProducts],
        ["/inquiry", t.inquiry],
      ],
    },
    {
      title: t.colCompany,
      links: [
        ["/about", t.about],
        ["/contacts", t.contacts],
        ["/faq", t.faq],
      ],
    },
    {
      title: t.colLegal,
      links: [
        ["/terms", t.terms],
        ["/privacy", t.privacy],
        ["/cookies", t.cookies],
      ],
    },
  ];

  return (
    <footer className="mx-auto mt-16 w-full max-w-[var(--page-max)] px-4 pb-6 sm:mt-24">
      <div className="panel panel-glow px-6 pb-24 pt-10 text-sm sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,1fr))]">
          <div>
            <p className="text-2xl font-bold">{SITE.name}</p>
            <p className="mt-2 text-secondary">{t.tagline}</p>
            <p className="mt-6 text-lg font-semibold">{t.callTitle}</p>
            <p className="mt-1 text-secondary">{t.callText}</p>
            <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="btn btn-secondary mt-4">
              {phone}
            </a>
            <Link href={localePath(lang, "/inquiry")} className="btn btn-primary mt-4 ml-3">
              {t.sendInquiry}
            </Link>
          </div>

          {columns.slice(0, 2).map((col) => (
            <FooterColumn key={col.title} lang={lang} col={col} />
          ))}
          {/* Reads the session, so it streams in; the blank place keeps the
              layout the same for everyone. Signed-in customers do not need
              the sign-in and registration links. */}
          <Suspense fallback={<div aria-hidden />}>
            <AccountColumn lang={lang} title={t.colAccount} login={t.login} register={t.register} />
          </Suspense>
          {columns.slice(2).map((col) => (
            <FooterColumn key={col.title} lang={lang} col={col} />
          ))}
        </div>

        <div className="mt-10 grid gap-6 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <h2 className={COLUMN_TITLE}>{t.colContact}</h2>
            <a href={`mailto:${email}`} className={LINK}>
              {email}
            </a>
          </div>
          <div>
            <h2 className={COLUMN_TITLE}>{t.address}</h2>
            <p className="text-secondary">{address}</p>
          </div>
          <div className="flex flex-col items-start gap-2 text-secondary">
            <CookieSettingsButton label={t.cookieSettings} />
            <p>
              © {SITE.name}. {t.rights}
            </p>
            {isTemp && <p className="text-xs">{t.tempNote}</p>}
          </div>
        </div>
      </div>
    </footer>
  );
}

type Column = { title: string; links: [string, string][] };

function FooterColumn({ lang, col }: { lang: Lang; col: Column }) {
  return (
    <nav aria-label={col.title}>
      <h2 className={COLUMN_TITLE}>{col.title}</h2>
      <ul className="flex flex-col gap-3">
        {col.links.map(([path, label]) => (
          <li key={path}>
            <Link href={localePath(lang, path)} className={LINK}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function AccountColumn({
  lang,
  title,
  login,
  register,
}: {
  lang: Lang;
  title: string;
  login: string;
  register: string;
}) {
  if (await getCurrentUser()) return <div aria-hidden />;
  return (
    <FooterColumn
      lang={lang}
      col={{
        title,
        links: [
          ["/login", login],
          ["/register", register],
        ],
      }}
    />
  );
}
