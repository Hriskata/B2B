import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { VariantPicker } from "@/components/variant-picker";
import { ProductSpecs } from "@/components/product-specs";
import { getDict, localePath, type Lang } from "@/i18n";
import { getPublicProduct, listPublicProducts } from "@/lib/catalog";
import { groupName } from "@/lib/groups";
import { getEnv } from "@/lib/env";
import { alternatesFor, pageUrl } from "@/lib/page-meta";
import { productImageSrc } from "@/lib/product-image-file";
import { productDescription, productImageAlt, productTitle } from "@/lib/product-text";
import { commonSpecData } from "@/lib/catalog-facts";
import { similarProducts } from "@/lib/similar-products";
import { breadcrumbJsonLd, productJsonLd, productProperties, serializeJsonLd } from "@/lib/seo";

type Params = Promise<{ slug: string }>;

export async function productMetadata(
  lang: Lang,
  params: Params,
): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProduct(slug);
  if (!product) return { title: getDict(lang).product.notFoundTitle };
  await connection();
  const path = `/products/${product.slug}`;
  const description = productDescription(product, lang).slice(0, 160);
  // No price in title, description or Open Graph data.
  const title = productTitle(product, lang);
  return {
    title,
    description,
    alternates: alternatesFor(lang, path),
    openGraph: {
      type: "website",
      title,
      description,
      url: pageUrl(lang, path),
      locale: getDict(lang).ogLocale,
      siteName: SITE.name,
      // The picture comes from opengraph-image.tsx next to the page.
    },
  };
}

export async function ProductView({
  lang,
  params,
}: {
  lang: Lang;
  params: Params;
}) {
  const { slug } = await params;
  const product = await getPublicProduct(slug);
  if (!product) notFound();
  const t = getDict(lang);
  const similar = similarProducts(await listPublicProducts(), product);

  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 py-8 sm:py-12">
      <Link href={localePath(lang, "/products")} className="text-sm underline">
        {t.product.back}
      </Link>
      <article className="mt-6 grid gap-6 md:grid-cols-2 md:gap-10">
        {/* Half of the page (84% of the screen, 1120 to 1760 px) from 768 px up, else full width. */}
        <ProductImage
          sku={product.sku}
          imageHash={product.imageHash}
          alt={productImageAlt(product, lang)}
          priority
          sizes="(min-width: 2100px) 880px, (min-width: 1334px) 42vw, (min-width: 1120px) 540px, (min-width: 768px) 50vw, 100vw"
          placeholder={t.product.photoPlaceholder}
        />
        <div className="flex flex-col gap-4">
          <h1 className="text-primary">{product.name}</h1>
          <p className="whitespace-pre-line text-secondary">
            {productDescription(product, lang)}
          </p>
          <ProductSpecs product={product} lang={lang} groupName={await groupName(product.series, lang)} />
          <p className="text-sm text-secondary">{t.product.inquiryNote}</p>
          {/* Adds the model to the inquiry list on /inquiry (in the page language). */}
          {product.layoutVariants.length > 0 ? (
            <VariantPicker
              variants={product.layoutVariants}
              names={t.specs.layoutVariants}
              legend={t.specs.layoutVariant}
              inquiryHref={localePath(lang, `/inquiry?product=${encodeURIComponent(product.slug)}`)}
              inquiryLabel={t.product.inquiry}
            />
          ) : (
            <Link
              href={localePath(lang, `/inquiry?product=${encodeURIComponent(product.slug)}`)}
              className="btn btn-primary w-fit"
            >
              {t.product.inquiry}
            </Link>
          )}
        </div>
        {/* Serialised and escaped by serializeJsonLd; contain no price. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              breadcrumbJsonLd([
                { name: t.header.products, url: pageUrl(lang, "/products") },
                {
                  name: product.name,
                  url: pageUrl(lang, `/products/${product.slug}`),
                },
              ]),
            ),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              productJsonLd(
                {
                  slug: product.slug,
                  name: product.name,
                  description: productDescription(product, lang),
                  sku: product.sku,
                  image: productImageSrc(product.sku, product.imageHash),
                  brand: SITE.name,
                  color: commonSpecData(lang).colour,
                  properties: productProperties(
                    product,
                    {
                      connector: t.specs.connector,
                      ports: t.specs.ports,
                      mpoPorts: t.specs.mpoPorts,
                      fibers: t.specs.fibers,
                      height: t.specs.height,
                      polish: t.specs.polishLabel,
                      temperature: t.specs.common.temperature,
                      coating: t.specs.common.coating,
                      compliance: t.specs.common.compliance,
                    },
                    commonSpecData(lang),
                  ),
                },
                getEnv().APP_URL,
                lang,
              ),
            ),
          }}
        />
      </article>
      {similar.length > 0 && (
        <section className="mt-12 sm:mt-16" aria-labelledby="similar-products">
          <h2 id="similar-products">{t.product.similar}</h2>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((p) => (
              <ProductCard key={p.slug} product={p} lang={lang} suggestion />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
