import type { Metadata } from "next";
import { InquiryDetailView } from "@/components/pages/customer-account-views";

export const metadata: Metadata = { title: "Запитване", robots: { index: false, follow: false } };

export default function Page({ params }: PageProps<"/account/inquiries/[id]">) {
  return <InquiryDetailView lang="bg" params={params} />;
}
