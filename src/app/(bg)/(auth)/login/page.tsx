import type { Metadata } from "next";
import { LoginView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Вход",
  robots: { index: false, follow: true },
};

export default function Page({ searchParams }: PageProps<"/login">) {
  return <LoginView lang="bg" searchParams={searchParams} />;
}
