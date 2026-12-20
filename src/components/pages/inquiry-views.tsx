import Link from "next/link";
import { Suspense } from "react";
import { InquiryForm } from "@/app/(bg)/inquiry/inquiry-form";
import { GuestToRegister } from "@/app/(bg)/inquiry/remember-product";
import { ClearInquiryList } from "@/app/(bg)/inquiry/sent/clear-list";
import { TrackLink, TrackOnMount } from "@/components/track-link";
import { localePath, type Lang } from "@/i18n";
import { getFormText } from "@/i18n/forms";
import { getCurrentUser } from "@/lib/auth/current";
import { listPublicProducts } from "@/lib/catalog";
import { productOptions } from "@/lib/product-options";

// The inquiry pages, once for both languages (/inquiry and /en/inquiry). Only
// a logged-in, active customer may open the form (checked on the server, and
// again in the action). ?product=<slug> from a product page adds that product
// to the list. A visitor who is not signed in registers first.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function InquiryView({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <Suspense fallback={null}>
        <InquiryBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function InquiryBody({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const t = getFormText(lang).inquiry;
  const user = await getCurrentUser();
  const { product, layout } = await searchParams;
  if (!user) {
    // They are sent straight to registration (GuestToRegister); the model they
    // came with is kept for later (in this browser). The text below shows only
    // while that happens, or without JavaScript.
    return (
      <>
        <h1>{t.title}</h1>
        <p className="mt-4 max-w-2xl text-secondary">{t.guestText}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <TrackLink href={localePath(lang, "/register")} place="inquiry-guest" cta="register" className="btn btn-primary">
            {t.register}
          </TrackLink>
          <Link href={localePath(lang, "/login")} className="btn btn-secondary">
            {t.login}
          </Link>
        </div>
        <GuestToRegister slug={typeof product === "string" ? product : null} layout={typeof layout === "string" ? layout : null} href={localePath(lang, "/register")} />
      </>
    );
  }
  const products = (await listPublicProducts()).map((p) => ({
    slug: p.slug,
    name: p.name,
    options: productOptions(p),
  }));
  return (
    <>
      <h1>{t.title}</h1>
      <p className="mt-3 mb-8 text-secondary">{t.intro}</p>
      <InquiryForm
        products={products}
        initialSlug={typeof product === "string" ? product : null}
        initialLayout={typeof layout === "string" ? layout : null}
        defaultName={user.fullName ?? ""}
        lang={lang}
      />
    </>
  );
}

// Confirmation after an inquiry. The customer learns only that it was sent,
// never the status of their company (decided). DRAFT wording, for approval.
export function InquirySentView({ lang }: { lang: Lang }) {
  const t = getFormText(lang).sent;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <ClearInquiryList />
      <TrackOnMount event="inquiry_submitted" />
      <h1>{t.title}</h1>
      <p className="mt-4">{t.text}</p>
      <p className="mt-6">
        <Link href={localePath(lang, "/products")} className="btn btn-secondary">
          {t.products}
        </Link>
      </p>
    </main>
  );
}
