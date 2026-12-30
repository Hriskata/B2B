import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import {
  countRegistrations,
  isRegistrationGroup,
  listRegistrations,
  registrationDeciders,
  REVIEW_NOTICE_COOKIE,
  type RegistrationGroup,
} from "@/lib/admin/registrations";
import { requireAdmin } from "@/lib/auth/current";
import { countryName, formatCompanyNumber, ruleFor } from "@/lib/company-number";
import { can } from "@/lib/permissions";
import { listPendingCompanyChanges } from "@/lib/admin/company-changes";
import { reviewCompanyChangeAction, reviewRegistrationAction } from "../manage-actions";
// The same buttons as on the inquiries page (D-42).
import { StatusConfirm } from "../inquiries/status-confirm";
import { STATUS_BADGE, StatusIcon } from "../inquiries/status-look";

const PANEL =
  "absolute inset-x-0 z-10 mt-2 flex scroll-mb-24 flex-col gap-2 rounded-md border border-line-ember bg-card p-3 sm:top-full sm:right-auto sm:w-72 sm:max-w-[calc(100vw-2rem)] lg:scroll-mb-4";
const BADGE = "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold";

export const metadata: Metadata = { title: "Регистрации (админ)" };

const when = new Intl.DateTimeFormat("bg-BG", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Sofia",
});

const GROUP_LABEL: Record<RegistrationGroup, string> = {
  waiting: "Чакащи",
  approved: "Одобрени",
  rejected: "Отхвърлени",
};

// Registrations in three sections. Waiting for manual review: every foreign
// company and every Bulgarian one the register did not confirm as active.
// "Преглед" sees them; only "преглед + редакция" may decide (checked again by
// the action on the server).
// What the register said, for the admin who decides.
function registryText(r: {
  country: string;
  registryState: string | null;
  registryStatus: string | null;
}): string {
  const code = r.registryStatus ? ` (код ${r.registryStatus})` : "";
  switch (r.registryState) {
    case "active":
      return `активна${code}`;
    case "inactive":
      return `НЕАКТИВНА${code}`;
    case "unknown":
      return `намерена, но статусът не е разпознат${code}; не е потвърдено, че е активна`;
    case "not_confirmed":
      return "регистърът не я намери, но това не е потвърдено като „няма такава фирма“; проверете ръчно";
    case "unavailable":
      return "регистърът не отговори; фирмата не е проверена";
    default:
      return r.country === "BG" ? "не е проверена" : "няма проверка (чуждестранна фирма)";
  }
}

const NOTICES = new Map<string, string>([
  ["approve", "Регистрацията е одобрена. Клиентът е уведомен по имейл."],
  ["reject", "Регистрацията е отхвърлена. Клиентът е уведомен по имейл."],
  [
    "approve-mail-failed",
    "Регистрацията е одобрена, но имейлът до клиента НЕ беше изпратен. Свържете се с клиента.",
  ],
  [
    "reject-mail-failed",
    "Регистрацията е отхвърлена, но имейлът до клиента НЕ беше изпратен. Свържете се с клиента.",
  ],
  [
    "already-decided",
    "Регистрацията вече е решена от друг администратор (или не съществува). Важи първото решение; вашето не е приложено.",
  ],
]);

export default function AdminRegistrationsPage({
  searchParams,
}: PageProps<"/admin/registrations">) {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <h1 className="mb-2">Регистрации</h1>
      <p className="mb-6 text-sm text-secondary">
        В „Чакащи“ са регистрациите за ръчен преглед. При одобрение клиентът може
        да изпраща запитвания, а при отхвърляне не може да влезе. И в двата
        случая получава имейл, а решението се записва в журнала. „Одобрени“
        съдържа и одобрените автоматично.
      </p>
      <Suspense>
        <Notice />
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// The outcome of this admin's last decision, from the short-lived cookie the
// action set (it expires after 30 seconds).
async function Notice() {
  await requireAdmin();
  const notice = (await cookies()).get(REVIEW_NOTICE_COOKIE)?.value;
  const text = notice ? NOTICES.get(notice) : undefined;
  if (!text) return null;
  return (
    <p role="status" className="mb-6 rounded-sm border border-line bg-card px-3 py-2">
      {text}
    </p>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const admin = await requireAdmin();
  const raw = (await searchParams).status;
  const tab: RegistrationGroup = isRegistrationGroup(raw) ? raw : "waiting";
  const [counts, registrations] = await Promise.all([countRegistrations(), listRegistrations(tab)]);
  const canReview = can(admin.role, "review_registrations");
  const deciders = tab === "waiting" ? new Map() : await registrationDeciders(registrations.map((r) => r.userId));
  return (
    <>
      <nav
        aria-label="Раздели с регистрации"
        className="mb-6 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {(Object.keys(GROUP_LABEL) as RegistrationGroup[]).map((g) => (
          <Link
            key={g}
            href={g === "waiting" ? "/admin/registrations" : `/admin/registrations?status=${g}`}
            aria-current={g === tab ? "page" : undefined}
            className={`shrink-0 rounded-sm border px-3 py-2 text-sm transition-colors ${
              g === tab
                ? "border-line-ember bg-raised text-primary"
                : "border-line text-secondary hover:bg-raised hover:text-primary"
            }`}
          >
            {GROUP_LABEL[g]} <span className="ml-1 text-secondary">{counts[g]}</span>
          </Link>
        ))}
      </nav>
      {counts[tab] > registrations.length && (
        <p className="mb-4 text-sm text-secondary">
          Показани са последните {registrations.length} от {counts[tab]}.
        </p>
      )}
      {registrations.length === 0 && <p>Няма регистрации в „{GROUP_LABEL[tab]}“.</p>}
    <ul className="flex flex-col gap-4">
      {registrations.map((r) => (
        <li key={r.userId} className="card card-pad">
          <h2>{r.companyName}</h2>
          {tab !== "waiting" && (
            <p className="mt-2">
              <span className={`${BADGE} ${STATUS_BADGE[tab === "rejected" ? "rejected" : "confirmed"]}`}>
                <StatusIcon name={tab === "rejected" ? "rejected" : "confirmed"} />
                {tab === "rejected" ? "Отхвърлена" : r.approvedAt ? "Одобрена от админ" : "Одобрена автоматично"}
              </span>
              {(r.rejectedAt ?? r.approvedAt) && (
                <span className="ml-2 text-sm text-secondary">
                  {when.format((r.rejectedAt ?? r.approvedAt)!)}
                </span>
              )}
              {(r.approvedAt || r.rejectedAt) && deciders.has(r.userId) && (
                <span className="ml-2 text-sm text-secondary">от {deciders.get(r.userId)}</span>
              )}
              {r.status === "blocked" && <span className="pill ml-2">Профилът е блокиран</span>}
            </p>
          )}
          {tab === "waiting" && r.companyBlockedAt && (
            <p className="mt-1 text-sm text-ember-300">
              Фирмата е блокирана: и след одобрение профилът няма да може да влезе.
            </p>
          )}
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            <dt className="text-secondary">Държава</dt>
            <dd>{countryName(r.country)}</dd>
            <dt className="text-secondary">{ruleFor(r.country).label}</dt>
            <dd>{formatCompanyNumber(r.country, r.companyNumber)}</dd>
            <dt className="text-secondary">Регистър</dt>
            <dd>{registryText(r)}</dd>
            {r.registryName && (
              <>
                <dt className="text-secondary">Име в регистъра</dt>
                <dd>{r.registryName}</dd>
              </>
            )}
            <dt className="text-secondary">Лице</dt>
            <dd>{r.fullName ?? "-"}</dd>
            <dt className="text-secondary">Имейл</dt>
            <dd>{r.email}</dd>
            <dt className="text-secondary">Регистрация</dt>
            <dd>{when.format(r.createdAt)}</dd>
            <dt className="text-secondary">Имейлът е потвърден</dt>
            <dd>{r.emailVerifiedAt ? when.format(r.emailVerifiedAt) : "-"}</dd>
          </dl>
          {tab !== "waiting" && canReview && r.status === "blocked" && (
            <p className="mt-3 text-sm text-secondary">
              За да преместите профила, първо го отблокирайте в „Клиенти и фирми“.
            </p>
          )}
          {/* Two clicks on purpose: the customer is told at once. */}
          {tab !== "waiting" && canReview && r.status !== "blocked" && (
            <div className="relative mt-4 flex flex-wrap items-start gap-2">
              <StatusConfirm
                name={`registration-${r.userId}`}
                label={
                  <>
                    <StatusIcon name={tab === "approved" ? "rejected" : "confirmed"} />
                    {tab === "approved" ? "Премести в „Отхвърлени“" : "Премести в „Одобрени“"}
                  </>
                }
                className={tab === "approved" ? "btn-outline" : "btn-primary"}
              >
                <form action={reviewRegistrationAction} className={PANEL}>
                  <input type="hidden" name="userId" value={r.userId} />
                  <input type="hidden" name="from" value={tab} />
                  <input type="hidden" name="decision" value={tab === "approved" ? "reject" : "approve"} />
                  <p className="text-sm text-secondary">
                    {tab === "approved"
                      ? "Клиентът ще бъде изведен от профила си, няма да може да влиза и ще получи имейл, че регистрацията не е одобрена."
                      : "Клиентът ще може да влиза и да изпраща запитвания и ще получи имейл за одобрението."}
                  </p>
                  <button type="submit" className="btn btn-primary">
                    Потвърждавам
                  </button>
                </form>
              </StatusConfirm>
            </div>
          )}
          {tab === "waiting" && canReview && (
            <div className="relative mt-4 flex flex-wrap items-start gap-2">
              <form action={reviewRegistrationAction}>
                <input type="hidden" name="userId" value={r.userId} />
                <input type="hidden" name="decision" value="approve" />
                <button type="submit" className="btn btn-primary">
                  <StatusIcon name="confirmed" />
                  Одобри
                </button>
              </form>
              {/* Two clicks on purpose: the customer is told at once. */}
              <StatusConfirm
                name={`registration-${r.userId}`}
                label={
                  <>
                    <StatusIcon name="rejected" />
                    Отхвърли
                  </>
                }
                className="btn-outline"
              >
                <form action={reviewRegistrationAction} className={PANEL}>
                  <input type="hidden" name="userId" value={r.userId} />
                  <input type="hidden" name="decision" value="reject" />
                  <p className="text-sm text-secondary">
                    Клиентът ще получи имейл, че регистрацията не е одобрена.
                  </p>
                  <button type="submit" className="btn btn-primary">
                    Потвърждавам отхвърлянето
                  </button>
                </form>
              </StatusConfirm>
            </div>
          )}
        </li>
      ))}
    </ul>
      {tab === "waiting" && <CompanyChanges />}
    </>
  );
}

// Customers who asked to change the company data of their profile (D-22).
// The profile keeps its old company until an admin approves; same right as
// the review of registrations.
async function CompanyChanges() {
  const admin = await requireAdmin();
  const changes = await listPendingCompanyChanges();
  if (changes.length === 0) return null;
  const canReview = can(admin.role, "review_registrations");
  const company = (c: { name: string; country: string; number: string }) =>
    `${c.name} · ${countryName(c.country)} · ${ruleFor(c.country).label}: ${formatCompanyNumber(c.country, c.number)}`;
  return (
    <section className="mt-10">
      <h2 className="mb-2">Промени на фирма</h2>
      <p className="mb-4 text-sm text-secondary">
        Клиенти, които поискаха да сменят данните на фирмата си. Профилът им работи със старите данни, докато
        не решите. При одобрение профилът минава към фирмата с новия номер (или се сменя името, ако се е
        променило само то); клиентът не получава имейл. При отхвърляне клиентът получава имейл. Решението е
        окончателно и се записва в журнала.
      </p>
      <ul className="flex flex-col gap-4">
        {changes.map((c) => (
          <li key={c.id} className="card card-pad">
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
              <dt className="text-secondary">Клиент</dt>
              <dd>
                {c.userName ?? "-"} · {c.userEmail}
              </dd>
              <dt className="text-secondary">Сега</dt>
              <dd>{company(c.from)}</dd>
              <dt className="text-secondary">Иска</dt>
              <dd>{company(c.to)}</dd>
              <dt className="text-secondary">Заявено</dt>
              <dd>{when.format(c.createdAt)}</dd>
              {c.targetExists && (
                <>
                  <dt className="text-secondary">Забележка</dt>
                  <dd>Фирма с този номер вече има в системата; при одобрение се запазва записаното ѝ име.</dd>
                </>
              )}
            </dl>
            {c.targetBlockedAt && (
              <p className="mt-2 text-sm text-ember-300">
                Новата фирма е блокирана: не може да се одобри (профилът би загубил достъп).
              </p>
            )}
            {canReview && (
              <div className="mt-4 flex flex-wrap items-start gap-3">
                {!c.targetBlockedAt && (
                  <form action={reviewCompanyChangeAction}>
                    <input type="hidden" name="requestId" value={c.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <button type="submit" className="btn btn-primary">
                      <StatusIcon name="confirmed" />
                      Одобри
                    </button>
                  </form>
                )}
                <form action={reviewCompanyChangeAction}>
                  <input type="hidden" name="requestId" value={c.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <button type="submit" className="btn btn-outline">
                    <StatusIcon name="rejected" />
                    Отхвърли и уведоми клиента
                  </button>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
