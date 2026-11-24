import type { Metadata } from "next";
import { InquiryView } from "@/components/pages/inquiry-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Запитване",
  robots: { index: false, follow: false },
};

export default function Page({ searchParams }: PageProps<"/inquiry">) {
  return <InquiryView lang="bg" searchParams={searchParams} />;
}
