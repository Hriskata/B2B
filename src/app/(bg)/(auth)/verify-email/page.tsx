import type { Metadata } from "next";
import { VerifyEmailView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Потвърждаване на имейл",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/verify-email">) {
  return <VerifyEmailView lang="bg" searchParams={searchParams} />;
}
