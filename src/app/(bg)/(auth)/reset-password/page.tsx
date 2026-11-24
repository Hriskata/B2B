import type { Metadata } from "next";
import { ResetPasswordView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Нова парола",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/reset-password">) {
  return <ResetPasswordView lang="bg" searchParams={searchParams} />;
}
