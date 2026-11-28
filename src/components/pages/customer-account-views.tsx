import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { cancelEmailChangeAction, signOutEverywhereAction } from "@/app/(bg)/account/settings/actions";
import {
  CompanyForm,
  ConfirmEmailChangeForm,
  EmailForm,
  PasswordForm,
  ProfileForm,
} from "@/app/(bg)/account/settings/settings-forms";
import { getAccountText, type AccountText } from "@/i18n/account";
import { translateMessage } from "@/i18n/forms";
import { getDict, localePath, type Lang } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/current";
import { getOwnProfile } from "@/lib/customer-account";
import { countryName, countryOptions, formatCompanyNumber, ruleFor } from "@/lib/company-number";
import { PASSWORD_RULES_TEXT } from "@/lib/password-policy";
import { getOwnInquiry, listOwnInquiries, type CustomerInquiry } from "@/lib/customer-inquiries";
import { choiceText } from "@/lib/product-options";

// The customer's own pages, once for both languages (/account and
// /en/account). Every page asks the server for the signed-in, active
// customer and shows only their own data; a visitor goes to the sign-in.

const MAIN = "mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12";

function formatter(lang: Lang) {
  return new Intl.DateTimeFormat(getDict(lang).localeTag, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Sofia",
  });
}

async function requireCustomer(lang: Lang) {
  const user = await getCurrentUser();
  if (!user) redirect(localePath(lang, "/login"));
  return user;
}

function Nav({ lang, t, current }: { lang: Lang; t: AccountText; current: "overview" | "inquiries" | "settings" }) {
  const item = (href: string, label: string, active: boolean) => (
    <Link
      href={localePath(lang, href)}
      aria-current={active ? "page" : undefined}
      className={`pill ${active ? "border-ember text-primary" : ""}`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label={t.title} className="mb-6 flex flex-wrap gap-2">
      {item("/account", t.navOverview, current === "overview")}
      {item("/account/inquiries", t.navInquiries, current === "inquiries")}
      {item("/account/settings", t.settings.nav, current === "settings")}
    </nav>
  );
}

function StatusPill({ t, status }: { t: AccountText; status: CustomerInquiry["status"] }) {
  return <span className="pill">{t.statuses[status]}</span>;
}

function InquiryCard({ lang, t, q }: { lang: Lang; t: AccountText; q: CustomerInquiry }) {
  const when = formatter(lang);
  const tag = getDict(lang).localeTag;
  return (
    <li className="card card-pad">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link href={localePath(lang, `/account/inquiries/${q.id}`)} className="font-medium">
          {t.inquiryTitle} · {when.format(q.createdAt)}
        </Link>
        <StatusPill t={t} status={q.status} />
      </div>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-secondary">
        {q.items.slice(0, 3).map((i) => (
          <li key={i.id}>
            {i.productName} · {i.quantity.toLocaleString(tag)} {t.pieces}
          </li>
        ))}
        {q.items.length > 3 && <li>+{q.items.length - 3}</li>}
      </ul>
    </li>
  );
}

export function AccountHomeView({ lang }: { lang: Lang }) {
  return (
    <main className={MAIN}>
      <Suspense fallback={null}>
        <AccountHomeBody lang={lang} />
      </Suspense>
    </main>
  );
}

async function AccountHomeBody({ lang }: { lang: Lang }) {
  const t = getAccountText(lang);
  const user = await requireCustomer(lang);
  const recent = await listOwnInquiries(user.id, 3);
  return (
    <>
      <h1 className="mb-1">{t.title}</h1>
      <p className="mb-6 text-secondary">
        {t.hello}, {user.fullName ?? user.email} · {t.company}: {user.companyName}
      </p>
      <Nav lang={lang} t={t} current="overview" />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-heading">{t.recent}</h2>
        <Link href={localePath(lang, "/inquiry")} className="btn btn-primary">
          {t.newInquiry}
        </Link>
      </div>
      {recent.length === 0 ? (
        <p>{t.noInquiries}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {recent.map((q) => (
              <InquiryCard key={q.id} lang={lang} t={t} q={q} />
            ))}
          </ul>
          <p className="mt-4">
            <Link href={localePath(lang, "/account/inquiries")}>{t.allInquiries}</Link>
          </p>
        </>
      )}
    </>
  );
}

export function InquiriesListView({ lang }: { lang: Lang }) {
  return (
    <main className={MAIN}>
      <Suspense fallback={null}>
        <InquiriesListBody lang={lang} />
      </Suspense>
    </main>
  );
}

async function InquiriesListBody({ lang }: { lang: Lang }) {
  const t = getAccountText(lang);
  const user = await requireCustomer(lang);
  const inquiries = await listOwnInquiries(user.id, 100);
  return (
    <>
      <h1 className="mb-6">{t.inquiriesTitle}</h1>
      <Nav lang={lang} t={t} current="inquiries" />
      {inquiries.length === 0 ? (
        <p>{t.noInquiries}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {inquiries.map((q) => (
            <InquiryCard key={q.id} lang={lang} t={t} q={q} />
          ))}
        </ul>
      )}
    </>
  );
}

export function InquiryDetailView({ lang, params }: { lang: Lang; params: Promise<{ id: string }> }) {
  return (
    <main className={MAIN}>
      <Suspense fallback={null}>
        <InquiryDetailBody lang={lang} params={params} />
      </Suspense>
    </main>
  );
}

async function InquiryDetailBody({ lang, params }: { lang: Lang; params: Promise<{ id: string }> }) {
  const t = getAccountText(lang);
  const user = await requireCustomer(lang);
  const { id } = await params;
  // Someone else's inquiry and a made-up address answer the same: not found.
  const q = await getOwnInquiry(user.id, id);
  if (!q) notFound();
  const when = formatter(lang);
  const tag = getDict(lang).localeTag;
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={localePath(lang, "/account/inquiries")}>← {t.back}</Link>
      </p>
      <h1 className="mb-2">
        {t.inquiryTitle} · {when.format(q.createdAt)}
      </h1>
      <p className="mb-2">
        {t.statusLabel}: <StatusPill t={t} status={q.status} />{" "}
        <span className="text-sm text-secondary">
          {t.statusSince} {when.format(q.statusChangedAt)}
        </span>
      </p>
      <p className="mb-6 text-secondary">{t.statusHelp[q.status]}</p>

      <h2 className="t-heading mb-2">{t.products}</h2>
      <ul className="mb-6 flex flex-col gap-1 text-sm">
        {q.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 border-b border-line py-1">
            <span>
              {i.productName}
              {choiceText(i, lang) && <span className="ml-2 text-secondary">{choiceText(i, lang)}</span>}
            </span>
            <span className="whitespace-nowrap">
              {i.quantity.toLocaleString(tag)} {t.pieces}
            </span>
          </li>
        ))}
      </ul>

      <dl className="mb-6 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-secondary">{t.contactPerson}</dt>
        <dd>{q.contactName}</dd>
        <dt className="text-secondary">{t.phone}</dt>
        <dd>{q.phone}</dd>
        {q.message && (
          <>
            <dt className="text-secondary">{t.message}</dt>
            <dd className="break-words whitespace-pre-line">{q.message}</dd>
          </>
        )}
      </dl>

      <h2 className="t-heading mb-2">{t.history}</h2>
      <ol className="flex flex-col gap-1 text-sm">
        {q.history.map((h, index) => (
          <li key={index}>
            {when.format(h.at)} · {t.statuses[h.status]}
          </li>
        ))}
      </ol>
    </>
  );
}

export function SettingsView({ lang }: { lang: Lang }) {
  return (
    <main className={MAIN}>
      <Suspense fallback={null}>
        <SettingsBody lang={lang} />
      </Suspense>
    </main>
  );
}

async function SettingsBody({ lang }: { lang: Lang }) {
  const t = getAccountText(lang);
  const s = t.settings;
  const user = await requireCustomer(lang);
  const profile = await getOwnProfile(user.id);
  if (!profile) notFound();
  const when = formatter(lang);
  const request = profile.changeRequest;
  const requestLabel =
    request?.status === "pending" ? s.requestPending : request?.status === "approved" ? s.requestApproved : s.requestRejected;
  return (
    <>
      <h1 className="mb-6">{s.title}</h1>
      <Nav lang={lang} t={t} current="settings" />

      <section className="card card-pad mb-6">
        <h2 className="t-heading mb-4">{s.profileTitle}</h2>
        <ProfileForm lang={lang} fullName={profile.fullName ?? ""} phone={profile.phone ?? ""} />
      </section>

      <section className="card card-pad mb-6">
        <h2 className="t-heading mb-2">{s.emailTitle}</h2>
        <p className="mb-4 text-sm text-secondary">
          {s.currentEmail}: {profile.email}
        </p>
        {profile.pendingEmail && (
          <form action={cancelEmailChangeAction} className="mb-4 flex flex-wrap items-center gap-3 text-sm">
            <input type="hidden" name="lang" value={lang} />
            <span>
              {s.emailPending}: {profile.pendingEmail}
            </span>
            <button type="submit" className="btn btn-secondary">
              {s.emailCancel}
            </button>
          </form>
        )}
        <EmailForm lang={lang} />
      </section>

      <section className="card card-pad mb-6">
        <h2 className="t-heading mb-4">{s.passwordTitle}</h2>
        <PasswordForm lang={lang} rules={translateMessage(lang, PASSWORD_RULES_TEXT)} />
      </section>

      <section className="card card-pad mb-6">
        <h2 className="t-heading mb-2">{s.companyTitle}</h2>
        <p className="mb-1 text-sm">
          {profile.company.name} · {countryName(profile.company.country, getDict(lang).htmlLang)} ·{" "}
          {ruleFor(profile.company.country, lang).label}: {formatCompanyNumber(profile.company.country, profile.company.number)}
        </p>
        {request && (
          <p className="mb-3 text-sm text-secondary">
            {requestLabel}: {request.name} · {countryName(request.country, getDict(lang).htmlLang)} ·{" "}
            {formatCompanyNumber(request.country, request.number)} ({when.format(request.decidedAt ?? request.createdAt)})
          </p>
        )}
        <p className="mb-4 text-sm text-secondary">{s.companyIntro}</p>
        <CompanyForm
          lang={lang}
          countries={countryOptions(getDict(lang).htmlLang)}
          current={{ country: profile.company.country, name: profile.company.name }}
        />
      </section>

      <section className="card card-pad">
        <h2 className="t-heading mb-2">{s.signOutTitle}</h2>
        <p className="mb-4 text-sm text-secondary">{s.signOutText}</p>
        <form action={signOutEverywhereAction}>
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="btn btn-secondary">
            {s.signOutButton}
          </button>
        </form>
      </section>
    </>
  );
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// The page behind the link in the mail to the new email address.
export function ConfirmEmailChangeView({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
      <Suspense fallback={null}>
        <ConfirmEmailChangeBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ConfirmEmailChangeBody({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const s = getAccountText(lang).settings;
  const { token } = await searchParams;
  return (
    <>
      <h1 className="mb-6">{s.confirmTitle}</h1>
      {typeof token === "string" && token ? (
        <ConfirmEmailChangeForm token={token} lang={lang} />
      ) : (
        <p>{s.confirmInvalid}</p>
      )}
    </>
  );
}
