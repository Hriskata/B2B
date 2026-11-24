import type { Metadata } from "next";
import { LoginView } from "@/components/pages/account-views";

// Not useful as a search result.
export const metadata: Metadata = {
  title: "Log in",
  robots: { index: false, follow: true },
};

export default function Page({ searchParams }: PageProps<"/en/login">) {
  return <LoginView lang="en" searchParams={searchParams} />;
}
