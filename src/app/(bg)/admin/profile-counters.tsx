import { parseYear, profileCounts, registrationsByMonth, registrationYears } from "@/lib/admin/accounts";

const MONTHS = ["Яну", "Фев", "Мар", "Апр", "Май", "Юни", "Юли", "Авг", "Сеп", "Окт", "Ное", "Дек"];

// Counters of the customer profiles for the admin portal (customers page) and
// a table of the registrations by month for a chosen year (?year=YYYY).
// Numbers only. Every signed-in admin may see them: the page asks for the
// admin first.
export async function ProfileCounters({ year }: { year?: string }) {
  const c = await profileCounts();
  const years = await registrationYears();
  const picked = parseYear(year);
  const chosen = picked && years.includes(picked) ? picked : years[0];
  const months = await registrationsByMonth(chosen);
  const cards: [string, number][] = [
    ["Всички профили", c.total],
    ["Активни", c.active],
    ["Чакат потвърждение на имейл", c.unverified],
    ["Чакат ръчен преглед", c.pendingReview],
    ["Отхвърлени", c.rejected],
    ["Блокирани", c.blocked],
    ["Нови този месец", c.newThisMonth],
    ["Нови тази година", c.newThisYear],
  ];
  const rows: [string, (m: (typeof months)[number]) => number][] = [
    ["Потвърдени автоматично", (m) => m.auto],
    ["Ръчно потвърдени", (m) => m.manual],
    ["Отхвърлени", (m) => m.rejected],
    ["Общо", (m) => m.total],
  ];
  const sum = (f: (m: (typeof months)[number]) => number) => months.reduce((a, m) => a + f(m), 0);
  return (
    <section aria-label="Брой профили" className="mb-6">
      <h2 className="t-heading mb-3">Профили</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map(([label, value]) => (
          <li key={label} className="card card-pad">
            <p className="text-sm text-secondary">{label}</p>
            <p className="t-heading">{value.toLocaleString("bg-BG")}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <h3 className="t-heading">Регистрации по месеци</h3>
        <form method="get" className="flex items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-secondary">
            Година
            <select name="year" defaultValue={String(chosen)} className="input">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-secondary">
            Покажи
          </button>
        </form>
      </div>
      <div className="card mt-3 overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <caption className="sr-only">Регистрации по месеци през {chosen}</caption>
          <thead>
            <tr className="text-left text-secondary">
              <th scope="col" className="px-3 py-2 font-medium">
                {chosen}
              </th>
              {MONTHS.map((m) => (
                <th key={m} scope="col" className="px-2 py-2 text-right font-medium">
                  {m}
                </th>
              ))}
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Година
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {label}
                </th>
                {months.map((m, i) => (
                  <td key={i} className="px-2 py-2 text-right tabular-nums">
                    {f(m).toLocaleString("bg-BG")}
                  </td>
                ))}
                <td className="px-3 py-2 text-right font-medium tabular-nums">
                  {sum(f).toLocaleString("bg-BG")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-secondary">
        Месецът е по датата на регистрация (календар в София). „Общо“ са всички профили, създадени през месеца,
        и включва и чакащите потвърждение на имейл или преглед, затова може да е повече от сбора на трите реда.
      </p>
    </section>
  );
}
