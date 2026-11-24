import type { Metadata } from "next";
import { InquiryView } from "@/components/pages/inquiry-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Inquiry",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/en/inquiry">) {
  return <InquiryView lang="en" searchParams={searchParams} />;
}
