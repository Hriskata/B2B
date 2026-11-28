import type { Metadata } from "next";
import { InquiriesListView } from "@/components/pages/customer-account-views";

export const metadata: Metadata = { title: "Моите запитвания", robots: { index: false, follow: false } };

export default function Page() {
  return <InquiriesListView lang="bg" />;
}
