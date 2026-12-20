import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/app/(bg)/(auth)/login/actions";
import { getCurrentUser } from "@/lib/auth/current";
import { getDict, localePath, type Lang } from "@/i18n";
import { SERIES_KEYS } from "@/lib/series";
import { CatalogMenu } from "./catalog-menu";
import { SiteLogo } from "./site-logo";
import { LanguageSwitch } from "./language-switch";

// Sign-in and registration exist in both languages: their links follow the page
// language (localePath).
export function SiteHeader({ lang }: { lang: Lang }) {
  const t = getDict(lang).header;
  return (
    <header className="border-b border-line bg-base">
      {/* Smaller gaps under 640 px, so the header fits a 320 px phone. */}
      <nav className="relative mx-auto flex w-full max-w-[var(--page-max)] items-center justify-between gap-2 px-4 py-3 sm:gap-3 md:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-4 md:gap-5">
          <Link
            href={localePath(lang, "/")}
            className="flex items-center text-primary hover:text-primary"
          >
            <SiteLogo priority />
          </Link>
          {/* The menu reads the current address. Most pages have it in their
              HTML (it opens without JavaScript, see catalog-menu.tsx); on a
              product page it streams in, and until then "Products" is a plain
              link to the catalog. */}
          <Suspense
            fallback={
              <Link href={localePath(lang, "/products")} className="t-small">
                {t.products}
              </Link>
            }
          >
            <CatalogMenu
              label={t.products}
              listLabel={t.seriesList}
              all={{ href: localePath(lang, "/products"), label: t.allProducts }}
              groups={SERIES_KEYS.map((key) => ({
                href: localePath(lang, `/series/${key}`),
                label: getDict(lang).series[key],
              }))}
            />
          </Suspense>
          <Link
            href={localePath(lang, "/about")}
            className="t-small hidden sm:inline"
          >
            {t.about}
          </Link>
          <Link
            href={localePath(lang, "/contacts")}
            className="t-small hidden sm:inline"
          >
            {t.contacts}
          </Link>
          <Link
            href={localePath(lang, "/faq")}
            className="t-small hidden sm:inline"
          >
            {t.faq}
          </Link>
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3 md:gap-4">
          <Suspense fallback={null}>
            <LanguageSwitch lang={lang} />
          </Suspense>
          {/* Reads the session cookie, so it streams in behind Suspense and the rest of the page stays static. */}
          {/* The placeholder is not wider than the guest buttons (only "Вход" on a
              phone), so the page does not grow sideways while it loads. */}
          <Suspense fallback={<span className="inline-block h-10 w-16 sm:w-48" aria-hidden />}>
            <AuthLinks lang={lang} />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

async function AuthLinks({ lang }: { lang: Lang }) {
  const t = getDict(lang).header;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Link href={localePath(lang, "/login")} className="btn btn-secondary whitespace-nowrap">
          {t.login}
        </Link>
        <Link
          href={localePath(lang, "/register")}
          className="btn btn-primary hidden sm:inline-flex"
        >
          {t.register}
        </Link>
      </div>
    );
  }
  return (
    <form action={logoutAction} className="flex min-w-0 items-center gap-3 text-sm">
      <input type="hidden" name="lang" value={lang} />
      <Link
        href={localePath(lang, "/account")}
        className="max-w-[14rem] truncate"
        title={user.companyName}
      >
        <span className="sm:hidden">{t.account}</span>
        <span className="hidden sm:inline">{user.email}</span>
      </Link>
      <button type="submit" className="btn btn-secondary">
        {t.logout}
      </button>
    </form>
  );
}
