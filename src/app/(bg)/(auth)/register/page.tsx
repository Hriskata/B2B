import type { Metadata } from "next";
import { RegisterView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Регистрация",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <RegisterView lang="bg" />;
}
