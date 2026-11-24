import type { Metadata } from "next";
import { VerifyEmailView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Confirm your email",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/en/verify-email">) {
  return <VerifyEmailView lang="en" searchParams={searchParams} />;
}
