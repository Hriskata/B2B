import type { Metadata } from "next";
import { ConfirmEmailChangeView } from "@/components/pages/customer-account-views";

// The link carries a one-time token: no referrer, not for search engines.
export const metadata: Metadata = {
  title: "Confirm your new email",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/en/account/confirm-email">) {
  return <ConfirmEmailChangeView lang="en" searchParams={searchParams} />;
}
