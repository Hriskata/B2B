import { connection } from "next/server";
import { getDict, localePath } from "@/i18n";
import { listPublicProducts } from "@/lib/catalog";
import { commonSpecRows } from "@/lib/catalog-facts";
import { getEnv } from "@/lib/env";
import { formatFibers } from "@/lib/product-options";
import { portMix } from "@/lib/product-text";
import { listGroups } from "@/lib/groups";
import { SITE } from "@/lib/site";

// Catalog text typed by an admin: no brackets (they would break a Markdown
// link) and no line breaks.
function plainText(text: string): string {
  return text.replace(/[[\]()]/g, " ").replace(/\s+/g, " ").trim();
}

// /llms.txt: a short plain-text map of the site for AI assistants (a proposed
// convention, llmstxt.org). Built only from public catalog data (published
// models) and the dictionaries, in English with links to both languages.
// Never a price.
export async function GET() {
  await connection();
  const root = getEnv().APP_URL.replace(/\/$/, "");
  const en = getDict("en");
  const url = (path: string) => `${root}${localePath("en", path)}`;
  const urlBg = (path: string) => `${root}${localePath("bg", path)}`;
  const nf = new Intl.NumberFormat("en", { useGrouping: false });
  const [products, groups] = await Promise.all([listPublicProducts(), listGroups("en")]);

  const facts = (p: (typeof products)[number]) => {
    const ports = portMix(p);
    return [
      p.ports !== null && ports.connector ? `${nf.format(p.ports)} ${ports.connector} ports` : null,
      ports.mpo !== null ? `${nf.format(ports.mpo)} MPO ports` : null,
      p.fibers !== null ? `${formatFibers(p, nf)} fibers` : null,
      p.rackUnits !== null ? `${p.rackUnits}RU` : null,
      p.polish.length ? `polish: ${p.polish.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join(", ");
  };

  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${en.home.lead} ${en.home.note}`,
    "",
    `The site is in Bulgarian (${urlBg("/")}) and English (${url("/")}).`,
    "",
    "## Series",
    ...groups.map(({ key, name }) => {
      const count = products.filter((p) => p.series === key).length;
      return `- [${plainText(name)}](${url(`/series/${key}`)}): ${count} ${count === 1 ? "model" : "models"}`;
    }),
    "",
    "## Models",
    ...products.map((p) => {
      const name = p.sku ? `${plainText(p.name)}, ${plainText(p.sku)}` : plainText(p.name);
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
      // Short, so an unpublished model leaves shared caches soon.
      "Cache-Control": "public, max-age=300",
    },
  });
}
