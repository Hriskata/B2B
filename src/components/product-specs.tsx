import type { PublicProduct } from "@/lib/catalog";
import { getDict, type Lang } from "@/i18n";
import { commonSpecRows } from "@/lib/catalog-facts";
import { ADAPTER_TYPES, PIGTAILS, adapterColorsOf } from "@/lib/adapter-options";
import { fiberTypesOf, polishesOf } from "@/lib/fiber-variants";
import { formatFibers } from "@/lib/product-options";

export function specSummary(p: PublicProduct, lang: Lang): string | null {
  const t = getDict(lang).specs;
  const nf = new Intl.NumberFormat(getDict(lang).localeTag);
  const parts = [
    p.ports !== null ? `${nf.format(p.ports)} ${t.portsUnit}` : null,
    p.fibers !== null ? `${formatFibers(p, nf)} ${t.fibersUnit}` : null,
    p.rackUnits !== null ? `${p.rackUnits}RU` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

// Key numbers and the full table. A value that is not known is not shown
// (nothing is invented); technical data the catalog does not have is listed
// as "on request".
export function ProductSpecs({
  product: p,
  lang,
  groupName,
}: {
  product: PublicProduct;
  lang: Lang;
  // The name of the model's series or added group.
  groupName: string | null;
}) {
  const dict = getDict(lang);
  const t = dict.specs;
  const nf = new Intl.NumberFormat(dict.localeTag);
  const tiles = [
    [t.ports, p.ports !== null ? nf.format(p.ports) : null],
    // One value: the standard configuration up to the largest variant ("24–96").
    [t.fibers, formatFibers(p, nf)],
    [t.height, p.rackUnits !== null ? `${p.rackUnits}RU` : null],
    [t.connector, p.connector],
  ].filter((x): x is [string, string] => x[1] !== null);

  const rows: [string, string][] = [];
  const add = (label: string, value: string | null) => {
    if (value) rows.push([label, value]);
  };
  add(t.sku, p.sku);
  add(t.series, groupName);
  add(t.connector, p.connector);
  add(t.ports, p.ports !== null ? nf.format(p.ports) : null);
  add(t.mpoPorts, p.mpoPorts !== null ? nf.format(p.mpoPorts) : null);
  // Read out of the variants ("SM/UPC", "MM/UPC"...); nothing when the model has none.
  const fiberTypes = fiberTypesOf(p.polish).map((f) => t.fiberTypes[f]);
  add(t.fiberType, fiberTypes.length > 0 ? fiberTypes.join(", ") : null);
  // The grade (OS2, OM4) only when an admin has set it for this model.
  add(t.fiberGrade, p.fiberGrades.length > 0 ? p.fiberGrades.join(", ") : null);
  const polishes = polishesOf(p.polish);
  add(t.polishType, polishes.length > 0 ? polishes.join(", ") : null);
  // The color follows the configuration (blue UPC, green APC, violet OM4).
  const colors = adapterColorsOf(p.polish, p.fiberGrades).map((c) => t.adapterColors[c]);
  add(t.adapterColor, colors.length > 0 ? colors.join(", ") : null);
  // Adapter type and pigtails only when an admin has set them for this model.
  const adapterTypes = ADAPTER_TYPES.filter((a) => p.adapterTypes.includes(a)).map((a) => t.adapterTypes[a]);
  add(t.adapterType, adapterTypes.length > 0 ? adapterTypes.join(", ") : null);
  const pigtails = PIGTAILS.filter((a) => p.pigtails.includes(a)).map((a) => t.pigtailOptions[a]);
  add(t.pigtails, pigtails.length > 0 ? pigtails.join(", ") : null);
  add(t.fibers, formatFibers(p, nf));
  add(t.height, p.rackUnits !== null ? `${p.rackUnits}RU` : null);
  add(t.fibersPerRu, p.fibersPerRu !== null ? nf.format(p.fibersPerRu) : null);
  add(t.splice, p.splice === null ? null : p.splice ? t.yes : t.no);
  // Shown only when the front door exists; "unknown" and "no" show nothing.
  add(t.frontDoor, p.frontDoor === true ? t.yes : null);
  // The same for every model in the owner's catalog.
  for (const [label, value] of commonSpecRows(lang)) add(label, value);

  return (
    <>
      {tiles.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map(([label, value]) => (
            <li key={label} className="card card-sm p-3 text-center">
              {/* One line always: a range like "144–288" gets a smaller size
                  so it fits the narrow tile instead of wrapping. */}
              <div
                className={`t-price flex h-8 items-center justify-center whitespace-nowrap leading-none ${
                  (value?.length ?? 0) > 6 ? "text-xl" : (value?.length ?? 0) > 4 ? "text-2xl" : ""
                }`}
              >
                {value}
              </div>
              <div className="text-xs text-secondary">{label}</div>
            </li>
          ))}
        </ul>
      )}
      {p.polish.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t.polishLabel}>
          {p.polish.map((v) => (
            <li key={v} className="pill">
              {v}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t.caption}</caption>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-medium">
                    {label}
                  </th>
                  <td className="py-2">{value}</td>
                </tr>
              ))}
              {t.onRequestRows.map((label) => (
                <tr key={label} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-medium">
                    {label}
                  </th>
                  <td className="py-2 text-secondary">{t.onRequest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
