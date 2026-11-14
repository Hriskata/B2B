export type StatsMetric = "inquiries" | "units";

export type StatsChartRow = {
  productId: string | number;
  name: string;
  published: boolean;
  inquiries: number;
  units: number;
};

const nf = new Intl.NumberFormat("bg-BG");

// Rows sorted for the chosen measure: largest first, ties by the other
// measure, then the order the query gave (catalog order).
export function sortForMetric<T extends StatsChartRow>(rows: T[], metric: StatsMetric): T[] {
  const other: StatsMetric = metric === "inquiries" ? "units" : "inquiries";
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => b.row[metric] - a.row[metric] || b.row[other] - a.row[other] || a.i - b.i)
    .map((x) => x.row);
}

// Bar length in percent of the largest value. A non-zero value always gets a
// visible sliver, so "1" is not drawn like "0".
export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max((value / max) * 100, 1);
}

// Horizontal bar chart: one bar per product for one measure (inquiries or
// requested units; two measures of different scale are never on one axis).
// Plain HTML and CSS, rendered on the server: no chart library, no JavaScript.
// The value is written at the end of every bar; hovering a row shows both
// measures. The full numbers are also in the table under the chart.
export function StatsChart({ rows, metric }: { rows: StatsChartRow[]; metric: StatsMetric }) {
  const max = Math.max(0, ...rows.map((r) => r[metric]));
  const unit = metric === "inquiries" ? "запитвания" : "поискани бройки";

  return (
    <figure className="stats-chart">
      <figcaption className="sr-only">
        {metric === "inquiries" ? "Запитвания по продукти" : "Поискани бройки по продукти"}
      </figcaption>
      <ul className="stats-chart-list">
        {rows.map((r) => (
          <li key={r.productId} className="stats-chart-row">
            <span className="stats-chart-label">
              {r.name}
              {!r.published && <span className="text-secondary"> (скрит)</span>}
            </span>
            <span className="stats-chart-track" aria-hidden>
              <span className="stats-chart-bar" style={{ width: `${barPercent(r[metric], max)}%` }} />
            </span>
            <span className="stats-chart-value">
              {nf.format(r[metric])}
              <span className="sr-only"> {unit}</span>
            </span>
            <span className="stats-chart-tip" aria-hidden>
              {nf.format(r.inquiries)} запитвания · {nf.format(r.units)} бр.
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
