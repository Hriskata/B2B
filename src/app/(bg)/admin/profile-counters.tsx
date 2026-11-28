import { parseMonth, profileCounts, registrationsInMonth } from "@/lib/admin/accounts";

// Counters of the customer profiles for the admin portal (customers page).
// Numbers only. Every signed-in admin may see them: the page asks for the
// admin first. The month picker is a plain GET form (?month=YYYY-MM).
export async function ProfileCounters({ month }: { month?: string }) {
  const c = await profileCounts();
  const picked = parseMonth(month);
  const monthly = picked ? await registrationsInMonth(picked.year, picked.month) : null;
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

      <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm text-secondary">
          Регистрации за месец
          <input
            type="month"
            name="month"
            defaultValue={picked ? month : ""}
            min="2000-01"
            max="2100-12"
            required
            className="input"
          />
        </label>
        <button type="submit" className="btn btn-secondary">
          Покажи
        </button>
      </form>
      {month && !picked && (
        <p role="alert" className="mt-2 text-ember-300">
          Изберете валиден месец.
        </p>
      )}
      {monthly && picked && (
        <div className="mt-3">
          <p className="text-sm text-secondary">
            Регистрирани през {String(picked.month).padStart(2, "0")}.{picked.year}:{" "}
            <strong className="text-primary">{monthly.total.toLocaleString("bg-BG")}</strong>
          </p>
          <p className="text-sm text-secondary">
            Сега: {monthly.active} активни · {monthly.unverified} чакат имейл ·{" "}
            {monthly.pendingReview} чакат преглед · {monthly.rejected} отхвърлени ·{" "}
            {monthly.blocked} блокирани
          </p>
        </div>
      )}
    </section>
  );
}
