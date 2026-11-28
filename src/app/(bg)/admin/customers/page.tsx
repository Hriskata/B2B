import type { Metadata } from "next";
import { Suspense } from "react";
import { listCustomers } from "@/lib/admin/accounts";
import { countryName, formatCompanyNumber, ruleFor } from "@/lib/company-number";
import { requireAdmin } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { ProfileCounters } from "../profile-counters";
import {
  setCompanyBlockedAction,
  setUserBlockedAction,
} from "../manage-actions";

export const metadata: Metadata = { title: "Клиенти (админ)" };

const STATUS_LABEL = {
  unverified: "Непотвърден имейл",
  active: "Активен",
  blocked: "Блокиран",
  pending_review: "Чака одобрение",
  rejected: "Отхвърлена регистрация",
} as const;

export default function AdminCustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <h1 className="mb-6">Клиенти и фирми</h1>
      <Suspense>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function BlockButton({
  blocked,
  label,
  unlabel,
}: {
  blocked: boolean;
  label: string;
  unlabel: string;
}) {
  return (
    <>
      <input type="hidden" name="blocked" value={blocked ? "false" : "true"} />
      <button type="submit" className="underline">
        {blocked ? unlabel : label}
      </button>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/customers">["searchParams"] }) {
  const admin = await requireAdmin();
  const { month } = await searchParams;
  const companies = await listCustomers();
  const canBlock = can(admin.role, "block_accounts");
  if (companies.length === 0) return <p>Все още няма регистрирани фирми.</p>;
  return (
    <>
    <ProfileCounters month={typeof month === "string" ? month : undefined} />
    <ul className="flex flex-col gap-4">
      {companies.map((c) => (
        <li key={c.id} className="card card-pad">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2>{c.name}</h2>
              <p className="text-sm text-secondary">
                {countryName(c.country)} · {ruleFor(c.country).label}{" "}
                {formatCompanyNumber(c.country, c.companyNumber)}
                {c.blockedAt && (
                  <strong className="ml-2 text-ember-300">
                    Фирмата е блокирана
                  </strong>
                )}
                {/* Decided 11.11.2026: an inactive company can register; admins
                    decide on its inquiries. */}
                {c.registryState === "inactive" && (
                  <strong className="ml-2 text-ember-300">
                    Неактивна в регистъра{c.registryStatus ? ` (код ${c.registryStatus})` : ""}
                  </strong>
                )}
              </p>
            </div>
            {canBlock && (
              <form action={setCompanyBlockedAction} className="text-sm">
                <input type="hidden" name="companyId" value={c.id} />
                <BlockButton
                  blocked={!!c.blockedAt}
                  label="Блокирай фирмата"
                  unlabel="Отблокирай фирмата"
                />
              </form>
            )}
          </div>
          <ul className="mt-3 divide-y divide-line text-sm">
            {c.users.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span>
                  {u.fullName && <>{u.fullName}, </>}
                  {u.email}{" "}
                  <span className="text-secondary">
                    - {STATUS_LABEL[u.status]}
                  </span>
                </span>
                {canBlock && (
                  <form action={setUserBlockedAction}>
                    <input type="hidden" name="userId" value={u.id} />
                    <BlockButton
                      blocked={u.status === "blocked"}
                      label="Блокирай профила"
                      unlabel="Отблокирай профила"
                    />
                  </form>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
    </>
  );
}
