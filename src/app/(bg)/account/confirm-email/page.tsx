import type { Metadata } from "next";
import { ConfirmEmailChangeView } from "@/components/pages/customer-account-views";

// The link carries a one-time token: no referrer, not for search engines.
export const metadata: Metadata = {
  title: "Потвърждаване на нов имейл",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/account/confirm-email">) {
  return <ConfirmEmailChangeView lang="bg" searchParams={searchParams} />;
}
