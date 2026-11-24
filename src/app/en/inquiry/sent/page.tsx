import type { Metadata } from "next";
import { InquirySentView } from "@/components/pages/inquiry-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Your inquiry has been sent",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <InquirySentView lang="en" />;
}
