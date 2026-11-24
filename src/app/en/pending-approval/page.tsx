import type { Metadata } from "next";
import { PendingApprovalView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Your account is waiting for approval",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PendingApprovalView lang="en" />;
}
