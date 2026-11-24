import type { Metadata } from "next";
import { ForgotPasswordView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Забравена парола",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <ForgotPasswordView lang="bg" />;
}
