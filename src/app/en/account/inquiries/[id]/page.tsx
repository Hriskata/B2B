import type { Metadata } from "next";
import { InquiryDetailView } from "@/components/pages/customer-account-views";

export const metadata: Metadata = { title: "Inquiry", robots: { index: false, follow: false } };

export default function Page({ params }: PageProps<"/en/account/inquiries/[id]">) {
  return <InquiryDetailView lang="en" params={params} />;
}
