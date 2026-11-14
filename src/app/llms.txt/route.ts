import { connection } from "next/server";
import { getDict, localePath } from "@/i18n";
import { listPublicProducts } from "@/lib/catalog";
import { commonSpecRows } from "@/lib/catalog-facts";
import { getEnv } from "@/lib/env";
import { formatFibers } from "@/lib/product-options";
import { SERIES_KEYS } from "@/lib/series";
import { SITE } from "@/lib/site";

// /llms.txt: a short plain-text map of the site for AI assistants (a proposed
// convention, llmstxt.org). Built only from public catalog data and the
// dictionaries, in English with links to both languages. Never a price.
export async function GET() {
  await connection();
  const root = getEnv().APP_URL.replace(/\/$/, "");
  const en = getDict("en");
  const url = (path: string) => `${root}${localePath("en", path)}`;
  const urlBg = (path: string) => `${root}${localePath("bg", path)}`;
  const nf = new Intl.NumberFormat("en", { useGrouping: false });
  const products = await listPublicProducts();

  const facts = (p: (typeof products)[number]) =>
    [
      p.ports !== null && p.connector ? `${nf.format(p.ports)} ${p.connector} ports` : null,
      p.mpoPorts !== null && p.connector === "LC/MPO" ? `${nf.format(p.mpoPorts)} MPO ports` : null,
      p.fibers !== null ? `${formatFibers(p, nf)} fibers` : null,
      p.rackUnits !== null ? `${p.rackUnits}RU` : null,
      p.polish.length ? `polish: ${p.polish.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join(", ");

  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${en.home.lead} ${en.home.note}`,
    "",
    `The site is in Bulgarian (${urlBg("/")}) and English (${url("/")}).`,
    "",
    "## Series",
    ...SERIES_KEYS.map((key) => {
      const count = products.filter((p) => p.series === key).length;
      return `- [${en.series[key]}](${url(`/series/${key}`)}): ${count} ${count === 1 ? "model" : "models"}`;
    }),
    "",
    "## Models",
    ...products.map((p) => {
      const name = p.sku ? `${p.name} (${p.sku})` : p.name;
      const f = facts(p);
      return `- [${name}](${url(`/products/${p.slug}`)})${f ? `: ${f}` : ""}`;
    }),
    "",
    "## Common to all models",
    ...commonSpecRows("en").map(([label, value]) => `- ${label}: ${value}`),
    `- ${en.specs.onRequestRows.join(", ")}: ${en.specs.onRequest.toLowerCase()}`,
    "",
    "## Pages",
    `- [${en.header.allProducts}](${url("/products")})`,
    `- [${en.header.about}](${url("/about")})`,
    `- [${en.header.contacts}](${url("/contacts")})`,
    `- [${en.header.faq}](${url("/faq")})`,
    `- [Sitemap](${root}/sitemap.xml)`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
