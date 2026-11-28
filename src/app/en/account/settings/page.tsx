import type { Metadata } from "next";
import { SettingsView } from "@/components/pages/customer-account-views";

export const metadata: Metadata = { title: "Account settings", robots: { index: false, follow: false } };

export default function Page() {
  return <SettingsView lang="en" />;
}
