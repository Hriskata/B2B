import { Inter } from "next/font/google";
import { Suspense } from "react";
import { getDict, type Lang } from "@/i18n";
import { AdminBottomSpace, AdminSidebar } from "./admin-sidebar";
import { Analytics } from "./analytics";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

// Inter, downloaded at build time and served from our own host (no request
// to Google when a visitor opens the site). Cyrillic is needed for Bulgarian.
const inter = Inter({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-inter",
  display: "swap",
});

// The <html> element and the shared frame of a language's root layout.
export function SiteShell({
  lang,
  children,
}: {
  lang: Lang;
  children: React.ReactNode;
}) {
  return (
    <html
      lang={getDict(lang).htmlLang}
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteHeader lang={lang} />
        {/* A logged-in admin keeps the admin menu (left column on a laptop or
            desktop) on every page, public ones included; nobody else sees it. */}
        <div className="flex flex-1 flex-col lg:flex-row">
          <Suspense fallback={null}>
            <AdminSidebar />
          </Suspense>
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
        <SiteFooter lang={lang} />
        <Suspense fallback={null}>
          <AdminBottomSpace />
        </Suspense>
        <Suspense fallback={null}>
          <Analytics lang={lang} />
        </Suspense>
      </body>
    </html>
  );
}
