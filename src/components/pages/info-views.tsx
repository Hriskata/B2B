import Link from "next/link";
import { PendingLegal } from "@/components/pending-legal";
import { getDict, localePath, type Lang } from "@/i18n";
import { SITE } from "@/lib/site";
import { cookieIntro, privacyText } from "@/i18n/privacy";

// "About", "Contact", "FAQ" and the legal pages, in both languages. Texts
// come from src/i18n; contact values from src/lib/site.ts (null until the
// owner gives them, then shown as "pending", never made up).

export function AboutView({ lang }: { lang: Lang }) {
  const t = getDict(lang).about;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <h1>{t.title}</h1>
      <p
        role="note"
        className="mt-4 rounded-sm border border-dashed border-line-ember px-3 py-2 text-sm text-secondary"
      >
        {t.draft}
      </p>
      <div className="mt-6 flex flex-col gap-4 text-lg text-secondary">
        {t.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </main>
  );
}

export function ContactsView({ lang }: { lang: Lang }) {
  const t = getDict(lang).contacts;
  const rows: [string, string | null][] = [
    [t.rows.company, SITE.operator.legalName],
    [t.rows.eik, SITE.operator.eik],
    [t.rows.address, SITE.operator.address],
    [t.rows.email, SITE.operator.email],
    [t.rows.phone, SITE.operator.phone],
  ];
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <h1>{t.title}</h1>
      <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-medium">{label}</dt>
            <dd className={value ? "" : "font-medium text-ember-300"}>
              {value ?? t.pending}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-secondary">{t.note}</p>
    </main>
  );
}

export function FaqView({ lang }: { lang: Lang }) {
  const t = getDict(lang).faq;
  const plain = (items: [string, string][]) =>
    items.map(([q, a]) => ({ q, a: a as React.ReactNode }));
  // Sign-in related pages exist in both languages.
  const groups = [
    ...t.groups.map((g) => ({ title: g.title, questions: plain(g.items) })),
    {
      title: t.accountTitle,
      questions: [
        ...plain(t.accountItems),
        {
          q: t.forgotQuestion,
          a: (
            <>
              {t.forgotBefore}
              <Link href={localePath(lang, "/forgot-password")} className="underline">
                {t.forgotLink}
              </Link>
              {t.forgotAfter}
            </>
          ),
        },
      ],
    },
  ];
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <h1>{t.title}</h1>
      {groups.map((g) => (
        <section key={g.title} className="mt-8">
          <h2 className="t-heading mb-3">{g.title}</h2>
          <div className="flex flex-col gap-3">
            {g.questions.map(({ q, a }) => (
              <details key={q} className="faq-row">
                <summary>{q}</summary>
                <div className="mt-3 text-secondary">{a}</div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

export function TermsView({ lang }: { lang: Lang }) {
  return <PendingLegal lang={lang} title={getDict(lang).legal.terms} />;
}

// A draft (D-40): shown with a clear note, the page stays noindex.
export function PrivacyView({ lang }: { lang: Lang }) {
  const { note, updated, sections } = privacyText(lang, SITE.operator);
  const pendingLabel = lang === "bg" ? "ЧАКА" : "PENDING";
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <h1>{getDict(lang).legal.privacy}</h1>
      <p role="note" className="mt-6 rounded-lg border border-dashed border-line-ember p-4 font-medium">
        {note}
      </p>
      <p className="mt-3 text-sm text-secondary">{updated}</p>
      {sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2>{section.title}</h2>
          {section.blocks.map((block, i) =>
            typeof block === "string" ? (
              <p key={i} className="mt-3 text-secondary">
                {block}
              </p>
            ) : Array.isArray(block) ? (
              <ul key={i} className="mt-3 list-disc space-y-1 pl-5 text-secondary">
                {block.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p key={i} className="mt-3 rounded-lg border border-dashed border-line-ember p-3 text-sm text-secondary">
                <span className="mr-2 font-medium text-ember-300">{pendingLabel}</span>
                {block.pending}
              </p>
            ),
          )}
        </section>
      ))}
    </main>
  );
}

// The table is a TECHNICAL inventory of what this site really sets (taken
// from the code), not a legal text.
// Cookie names in monospace; a vendor name (Cloudflare Turnstile) is plain text.
function monoFor(name: string): string {
  return /^_?[a-z0-9_*, ]+$/.test(name) ? "font-mono" : "";
}

export function CookiesView({ lang }: { lang: Lang }) {
  const t = getDict(lang).legal;
  const intro = cookieIntro(lang, SITE.operator.email);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <h1>{t.cookies}</h1>
      <p role="note" className="mt-6 rounded-lg border border-dashed border-line-ember p-4 font-medium">
        {intro.note}
      </p>
      <p className="mt-3 text-sm text-secondary">{intro.updated}</p>
      {intro.blocks.map((block) => (
        <p key={block} className="mt-3 text-secondary">
          {block}
        </p>
      ))}
      <section className="mt-8">
        <h2>{t.cookiesHeading}</h2>
        {t.groups.map((group) => (
          <div key={group.title} className="mt-8">
            <h3 className="text-lg font-semibold">{group.title}</h3>
            <p className="mt-1 text-sm text-secondary">{group.ask}</p>
            {group.rows.length === 0 ? (
              <p className="mt-3 text-sm">{group.none}</p>
            ) : (
              <>
                {/* Phone: one small card per cookie. */}
                <ul className="mt-3 flex flex-col gap-3 md:hidden">
                  {group.rows.map((row) => (
                    <li key={row[0]} className="card p-4 text-sm">
                      <p className={`break-words font-semibold ${monoFor(row[0])}`}>{row[0]}</p>
                      <p className="mt-2">{row[1]}</p>
                      <p className="mt-2 text-secondary">
                        {t.cols[2]}: {row[2]}
                      </p>
                    </li>
                  ))}
                </ul>
                {/* Larger screens: a table. */}
                <table className="mt-3 hidden w-full border-collapse text-left text-sm md:table">
                  <caption className="sr-only">{group.title}</caption>
                  <thead>
                    <tr className="border-b border-line">
                      <th className="w-1/4 py-2 pr-4">{t.cols[0]}</th>
                      <th className="py-2 pr-4">{t.cols[1]}</th>
                      <th className="w-1/5 py-2">{t.cols[2]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row) => (
                      <tr key={row[0]} className="border-b border-line align-top">
                        <td className={`break-words py-2 pr-4 ${monoFor(row[0])}`}>{row[0]}</td>
                        <td className="py-2 pr-4">{row[1]}</td>
                        <td className="py-2">{row[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        ))}
        <p className="mt-8 text-sm text-secondary">{t.notes}</p>
      </section>
    </main>
  );
}
