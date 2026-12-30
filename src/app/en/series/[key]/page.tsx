import type { Metadata } from "next";
import { SeriesView, seriesMetadata } from "@/components/pages/series-view";
import { SERIES_KEYS } from "@/lib/series";

// The built-in series are prerendered; added groups (D-45) render on request.
// An unknown key is a real 404 (proxy.ts).
export const instant = false;

export function generateStaticParams() {
  return SERIES_KEYS.map((key) => ({ key }));
}

export function generateMetadata({
  params,
}: PageProps<"/en/series/[key]">): Promise<Metadata> {
  return seriesMetadata("en", params);
}

export default function Page({ params }: PageProps<"/en/series/[key]">) {
  return <SeriesView lang="en" params={params} />;
}
