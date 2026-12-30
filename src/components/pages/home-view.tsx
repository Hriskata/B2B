import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductShowcase } from "@/components/showcase/product-showcase";
import { StickyCta } from "@/components/sticky-cta";
import { TrackLink } from "@/components/track-link";
import { getDict, localePath, type Lang } from "@/i18n";
import { listPublicProducts, type PublicProduct } from "@/lib/catalog";
import { getEnv } from "@/lib/env";
import { productImageSrc } from "@/lib/product-image-file";
import { organizationJsonLd, serializeJsonLd } from "@/lib/seo";
import { listGroups } from "@/lib/groups";
import { SITE } from "@/lib/site";

const SECTION = "mt-16 sm:mt-24";

// The goal of the page is an inquiry; a guest who follows the main button is
// asked to register first (see /inquiry). Every number comes from the catalog
// data, the wording is a draft for the owner to approve, and nothing here shows
// a price. The links follow the page language.
export function HomeView({ lang }: { lang: Lang }) {
  const dict = getDict(lang);
  const t = dict.home;
  // A few of the real questions, one from each of the first groups.
  const questions = dict.faq.groups.map((g) => g.items[0]).slice(0, 4);

  return (
    <main className="mx-auto w-full max-w-[var(--page-max)] flex-1 px-4 pb-12">
      {/* 1. Opening screen: text on the left, the panel large on the right. */}
      <section className="grid items-center gap-8 py-8 lg:min-h-[34rem] lg:grid-cols-[6fr_7fr] lg:py-12">
        <div>
          <p className="t-label text-ember-300">ODFFiber</p>
          <h1 className="mt-4 text-balance text-primary">{t.headline}</h1>
          <p className="mt-4 text-lg text-secondary">{t.subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3" data-main-cta>
            <TrackLink href={localePath(lang, "/inquiry")} place="hero" cta="inquiry" className="btn btn-primary">
              {t.ctaInquiry}
            </TrackLink>
            <TrackLink href={localePath(lang, "/products")} place="hero" cta="catalog" className="btn btn-secondary">
              {t.ctaCatalog}
            </TrackLink>
          </div>
        </div>
        <div className="relative">
          <div
            aria-hidden
            className="absolute inset-x-0 inset-y-[-10%] bg-[radial-gradient(closest-side,var(--ember-600),var(--ember-900)_55%,transparent)]"
          />
          <Image
            src="/images/hero-uds-lc432-transparent.webp"
            alt={t.heroAlt}
            width={1289}
            height={663}
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="relative h-auto w-full"
          />
        </div>
      </section>

      {/* 2. Numbers, 3. series: both computed from the catalog. */}
      <Suspense fallback={<div className="h-96" aria-hidden />}>
        <NumbersAndSeries lang={lang} />
      </Suspense>

      {/* 4. The product up close. */}
      <Suspense>
        <ProductShowcase lang={lang} />
      </Suspense>

      {/* 5. Advantages and applications in one section. */}
      <section className={`${SECTION} grid gap-10 lg:grid-cols-2 lg:gap-16`}>
        <div>
          <h2 className="t-display-l text-primary">{t.featuresTitle}</h2>
          <ul className="mt-6">
            {t.features.map(([title, text]) => (
              <li key={title} className="border-t border-line py-5">
                <h3 className="text-primary">{title}</h3>
                <p className="mt-1 text-secondary">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="card card-pad self-start">
          <h2 className="t-heading text-primary">{t.applicationsTitle}</h2>
          <dl className="mt-4">
            {t.applications.map(([abbr, text]) => (
              <div key={abbr} className="flex items-baseline gap-6 border-t border-line py-4">
                <dt className="t-card-title w-16 shrink-0 text-ember-300">{abbr}</dt>
                <dd className="text-secondary">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 6. Questions. */}
      <section className={`${SECTION} mx-auto max-w-3xl`}>
        <h2 className="t-display-l text-center text-primary">{t.faqLink}</h2>
        <div className="mt-8 grid gap-3">
          {questions.map(([q, a]) => (
            <details key={q} className="faq-row">
              <summary>{q}</summary>
              <p className="mt-3 text-secondary">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center">
          <Link href={localePath(lang, "/faq")} className="btn btn-secondary">
            {t.allQuestions}
          </Link>
        </p>
      </section>

      {/* 7. Closing call, with the three steps of "how it works". */}
      <section className={`${SECTION} panel panel-glow px-6 pb-32 pt-14 text-center sm:px-12`}>
        <h2 className="t-display-l mx-auto max-w-2xl text-primary">{t.ctaTitle}</h2>
        <ol className="mx-auto mt-6 flex max-w-3xl flex-col justify-center gap-3 text-secondary sm:flex-row sm:gap-8">
          {t.how.map(([title], index) => (
            <li key={title}>
              <span className="mr-2 text-ember-300">{index + 1}</span>
              {title}
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-4 max-w-xl text-secondary">{t.ctaText}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3" data-main-cta>
          <TrackLink href={localePath(lang, "/inquiry")} place="final" cta="inquiry" className="btn btn-primary">
            {t.ctaInquiry}
          </TrackLink>
          <TrackLink href={localePath(lang, "/login")} place="final" cta="login" className="btn btn-secondary">
            {t.ctaLogin}
          </TrackLink>
        </div>
      </section>

      <StickyCta href={localePath(lang, "/inquiry")} label={t.ctaInquiry} />

      <Suspense>
        <OrganizationData />
      </Suspense>
    </main>
  );
}

// The fiber range of a set of models, from the standard configuration to the
// largest variant.
function fiberRange(models: PublicProduct[], unit: string): string | null {
  const low = models.flatMap((p) => (p.fibers === null ? [] : [p.fibers]));
  if (low.length === 0) return null;
  const high = models.flatMap((p) => {
    const max = p.maxFibersVariant ?? p.fibers;
    return max === null ? [] : [max];
  });
  const min = Math.min(...low);
  const max = Math.max(...high);
  return `${min === max ? min : `${min}–${max}`} ${unit}`;
}

async function NumbersAndSeries({ lang }: { lang: Lang }) {
  await connection();
  const dict = getDict(lang);
  const t = dict.home;
  const [products, groups] = await Promise.all([listPublicProducts(), listGroups(lang)]);
  const fibers = products.flatMap((p) => (p.fibers === null ? [] : [p.fibers]));
  const density = products.flatMap((p) => (p.fibersPerRu === null ? [] : [p.fibersPerRu]));
  if (products.length === 0 || fibers.length === 0) return null;

  const nf = new Intl.NumberFormat(dict.localeTag, { useGrouping: false });
  // A number is shown only when at least one model has it (no "-Infinity").
  const numbers: [string, string][] = [
    [String(products.length), t.stats.models],
    ...(density.length > 0
      ? [[nf.format(Math.max(...density)), t.stats.density] as [string, string]]
      : []),
    [nf.format(Math.max(...fibers)), t.stats.panel],
  ];

  const series = groups.flatMap(({ key, name }) => {
    const models = products.filter((p) => p.series === key);
    if (models.length === 0) return [];
    // The picture of the densest model that has one.
    const picture = [...models]
      .sort((a, b) => (b.fibers ?? 0) - (a.fibers ?? 0))
      .map((p) => productImageSrc(p.sku, p.imageHash))
      .find((src) => src !== null);
    const units = [...new Set(models.flatMap((p) => (p.rackUnits === null ? [] : [p.rackUnits])))]
      .sort((a, b) => a - b)
      .map((u) => `${u}RU`)
      .join(", ");
    const facts = [fiberRange(models, t.fibersUnit), units].filter(Boolean).join(" · ");
    const count = t.modelCount(models.length);
    return [{ key, name, picture, facts, count }];
  });

  return (
    <>
      <ul className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {numbers.map(([value, label]) => (
          <li key={label} className="px-6 py-6 sm:py-8">
            <div className="t-display-l tabular-nums text-primary">{value}</div>
            <div className="mt-2 text-sm text-secondary">{label}</div>
          </li>
        ))}
      </ul>

      <section className={SECTION}>
        <h2 className="t-display-l text-primary">{t.seriesTitle}</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {series.map((s) => (
            <li key={s.key}>
              <Link href={localePath(lang, `/series/${s.key}`)} className="card card-interactive flex h-full flex-col overflow-hidden">
                <div className="photo-tile relative m-3 aspect-[16/9]">
                  {s.picture ? (
                    <Image
                      src={s.picture}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-contain p-4"
                    />
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-primary">{s.name}</h3>
                  <p className="mt-2 text-secondary">{s.facts}</p>
                  <p className="mt-4 text-sm text-ember-300">{s.count} →</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

async function OrganizationData() {
  await connection();
  return (
    // Serialised and escaped by serializeJsonLd; name and URL only.
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(
          organizationJsonLd(SITE.name, getEnv().APP_URL),
        ),
      }}
    />
  );
}
