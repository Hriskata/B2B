import type { Metadata } from "next";
import { AccountHomeView } from "@/components/pages/customer-account-views";

// The customer's own page: not for search engines.
export const metadata: Metadata = { title: "Моят профил", robots: { index: false, follow: false } };

export default function Page() {
  return <AccountHomeView lang="bg" />;
}
