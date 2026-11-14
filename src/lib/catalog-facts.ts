import { getDict, type Lang } from "@/i18n";

// Specifications that are the same for every model, from the icons at the
// bottom of each product page of the owner's PDF catalog (printed pages 07-31,
// PDF pages 8-32, all 25 models, read 14.11.2026): compliance RoHS, REACH; coating powder; colour
// black; temperature -20 °C to +60 °C. The material ("Steel I Alu") is not
// shown: it is unclear whether a panel is aluminium or steel, a question for
// the owner (docs/TODO-DATA.md); until then the row stays "on request".
// They are shown for EVERY product, also one an admin adds later: if a model
// ever differs (an accessory, another housing), these become product fields.
// The series page lists the same facts as text (series.common in src/i18n).
export const COMMON_SPECS = {
  temperatureC: { min: -20, max: 60 },
  compliance: ["RoHS", "REACH"],
} as const;

// The same facts for structured data, in the page language.
export function commonSpecData(lang: Lang) {
  const t = getDict(lang).specs.common;
  return {
    temperatureC: COMMON_SPECS.temperatureC,
    coating: t.coatingPowder,
    colour: t.colourBlack,
    compliance: COMMON_SPECS.compliance,
  };
}

// Table rows [label, value] in the page language.
export function commonSpecRows(lang: Lang): [string, string][] {
  const t = getDict(lang).specs.common;
  const { min, max } = COMMON_SPECS.temperatureC;
  const deg = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n)} °C`;
  return [
    [t.coating, t.coatingPowder],
    [t.colour, t.colourBlack],
    [t.temperature, t.temperatureRange(deg(min), deg(max))],
    [t.compliance, COMMON_SPECS.compliance.join(", ")],
  ];
}
