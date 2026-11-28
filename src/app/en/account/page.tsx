import type { Metadata } from "next";
import { AccountHomeView } from "@/components/pages/customer-account-views";

export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false } };

export default function Page() {
  return <AccountHomeView lang="en" />;
}
