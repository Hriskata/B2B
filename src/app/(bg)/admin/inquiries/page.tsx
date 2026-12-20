import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { listInquiries } from "@/lib/admin/inquiries";
import { listInquiryMessages } from "@/lib/admin/inquiry-messages";
import { requireAdmin } from "@/lib/auth/current";
import { countryName, formatCompanyNumber, ruleFor } from "@/lib/company-number";
import { can } from "@/lib/permissions";
import { choiceText } from "@/lib/product-options";
import { allowedNextStatuses, isInquiryStatus, type AdminSettableStatus } from "@/lib/inquiry-status";
import { decideInquiryAction, setInquiryStatusAction } from "../manage-actions";
import { ReplyForm } from "./reply-form";

const dateBg = new Intl.DateTimeFormat("bg-BG", { dateStyle: "medium", timeZone: "Europe/Sofia" });
const dateEn = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Europe/Sofia" });

const STATUS_LABEL = {
  received: "Получено",
  confirmed: "Потвърдена",
  sent: "Изпратена",
  rejected: "Отхвърлена",
} as const;

// Button text, and the note shown before the confirmation: what the customer
// gets. Only "sent" and "rejected" email the customer (D-22).
const STATUS_BUTTON: Record<AdminSettableStatus, string> = {
  confirmed: "Потвърди",
  sent: "Изпратена",
  rejected: "Отхвърлена",
};

const STATUS_NOTE: Record<AdminSettableStatus, string> = {
  confirmed:
    "Статусът става „Потвърдена“. Клиентът няма да получи имейл: ще вижда промяната само в профила си.",
  sent: "Статусът става „Изпратена“, не може да се върне и клиентът получава имейл.",
  rejected: "Статусът става „Отхвърлена“, не може да се върне и клиентът получава имейл.",
};

export const metadata: Metadata = { title: "Запитвания (админ)" };

const when = new Intl.DateTimeFormat("bg-BG", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Sofia",
});

// The latest inquiries. An inquiry of a company that is inactive in the
// register carries a flag only admins see; "преглед + редакция" decides
// whether to take it (checked again on the server). The customer sees none
// of this. Everything the customer typed is shown as plain text.
export default function AdminInquiriesPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8">
      <h1 className="mb-2">Запитвания</h1>
      <p className="mb-6 text-sm text-secondary">
        Последните 200 запитвания, най-новите отгоре. Собствениците получават имейл за всяко ново
        запитване.
      </p>
      <Suspense>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const me = await requireAdmin();
  const canDecide = can(me.role, "decide_inquiries");
  const canSetStatus = can(me.role, "update_inquiry_status");
  const canMessage = can(me.role, "message_inquiries");
  const inquiries = await listInquiries(200);
  if (inquiries.length === 0) return <p>Все още няма запитвания.</p>;
  const messages = await listInquiryMessages(inquiries.map((q) => q.id));
  return (
    <ul className="flex flex-col gap-4">
      {inquiries.map((q) => (
        <li key={q.id} className={`card card-pad ${q.companyInactive ? "card-highlight" : ""}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{q.companyName}</p>
            <p className="text-sm text-secondary">{when.format(q.createdAt)}</p>
          </div>
          <p className="mt-1 text-sm">
            <span className="pill mr-2">{STATUS_LABEL[isInquiryStatus(q.status) ? q.status : "received"]}</span>
            <span className="text-secondary">от {when.format(q.statusChangedAt)}</span>
          </p>
          <p className="text-sm text-secondary">
            {countryName(q.country)} · {ruleFor(q.country).label}:{" "}
            {formatCompanyNumber(q.country, q.companyNumber)} · {q.email}
          </p>
          {q.companyInactive && (
            <p className="mt-2 rounded-sm border border-dashed border-line-ember px-3 py-2 text-sm">
              <span className="pill mr-2">Неактивна или заличена в регистъра</span>
              {q.registryStatus ? `код ${q.registryStatus}. ` : ""}
              {q.decision === "accepted"
                ? `Поето от ${q.decidedBy ?? "изтрит админ"}${q.decidedAt ? `, ${when.format(q.decidedAt)}` : ""}.`
                : q.decision === "declined"
                  ? `Отказано от ${q.decidedBy ?? "изтрит админ"}${q.decidedAt ? `, ${when.format(q.decidedAt)}` : ""}.`
                  : "Чака решение дали да се поеме."}
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {q.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 border-b border-line py-1">
                <span>
                  {i.productName}
                  {choiceText(i) && <span className="ml-2 text-secondary">{choiceText(i)}</span>}
                </span>
                <span className="whitespace-nowrap">{i.quantity.toLocaleString("bg-BG")} бр.</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="text-secondary">Контактно лице</dt>
            <dd>{q.contactName}</dd>
            <dt className="text-secondary">Телефон</dt>
            <dd>{q.phone}</dd>
            {q.message && (
              <>
                <dt className="text-secondary">Съобщение</dt>
                <dd className="break-words whitespace-pre-line">{q.message}</dd>
              </>
            )}
          </dl>
          {messages.has(q.id) && (
            <section className="mt-4">
              <h2 className="mb-2 text-sm font-medium">Изпратени писма</h2>
              <ul className="flex flex-col gap-2">
                {messages.get(q.id)!.map((m) => (
                  <li key={m.id} className="rounded-sm border border-line px-3 py-2 text-sm">
                    <p className="text-secondary">
                      {when.format(m.createdAt)} · {m.adminEmail}
                      {m.state !== "sent" && (
                        <span className="pill ml-2">
                          {m.state === "failed" ? "НЕ е изпратено" : "Не е потвърдено, че е изпратено"}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 font-medium break-words">{m.subject}</p>
                    <p className="mt-1 break-words whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {canMessage && (!q.companyInactive || q.decision === "accepted") && (
            <ReplyForm
              inquiryId={q.id}
              clientKey={randomUUID()}
              to={q.email}
              defaultSubject={
                q.lang === "en"
                  ? `About your inquiry of ${dateEn.format(q.createdAt)}`
                  : `Относно вашето запитване от ${dateBg.format(q.createdAt)}`
              }
              canMarkConfirmed={canSetStatus && q.status === "received"}
            />
          )}
          {canSetStatus &&isInquiryStatus(q.status) && allowedNextStatuses(q.status).length > 0 && (
            <div className="mt-3 flex flex-wrap items-start gap-2">
              {/* The three buttons look and work the same: each opens a short
                  note about what the customer will get, then a confirmation. */}
              {allowedNextStatuses(q.status).map((next) => (
                <details key={next} name={`status-${q.id}`} className="relative">
                  <summary className="btn btn-secondary cursor-pointer list-none">{STATUS_BUTTON[next]}</summary>
                  {/* Opens over the card, so the three buttons stay in one row. The
                      same name makes the browser keep only one of them open. */}
                  <form
                    action={setInquiryStatusAction}
                    className="absolute top-full left-0 z-10 mt-2 flex w-72 flex-col gap-2 rounded-md border border-line-ember bg-card p-3"
                  >
                    <p className="text-sm text-secondary">{STATUS_NOTE[next]}</p>
                    <input type="hidden" name="inquiryId" value={q.id} />
                    <input type="hidden" name="status" value={next} />
                    <button type="submit" className="btn btn-primary">
                      Потвърждавам: {STATUS_LABEL[next]}
                    </button>
                  </form>
                </details>
              ))}
            </div>
          )}
          {canDecide && q.companyInactive && !q.decision && (
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={decideInquiryAction}>
                <input type="hidden" name="inquiryId" value={q.id} />
                <input type="hidden" name="decision" value="accepted" />
                <button type="submit" className="btn btn-primary">
                  Поеми запитването
                </button>
              </form>
              <form action={decideInquiryAction}>
                <input type="hidden" name="inquiryId" value={q.id} />
                <input type="hidden" name="decision" value="declined" />
                <button type="submit" className="btn btn-secondary">
                  Откажи
                </button>
              </form>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
