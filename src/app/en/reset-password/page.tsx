import type { Metadata } from "next";
import { ResetPasswordView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "New password",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/en/reset-password">) {
  return <ResetPasswordView lang="en" searchParams={searchParams} />;
}
