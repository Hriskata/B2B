import { readProductPhoto } from "@/lib/product-photo";

// The address holds the hash of the content, so it can be cached for good.
export async function GET(_request: Request, { params }: RouteContext<"/product-images/[hash]">) {
  const { hash } = await params;
  const data = await readProductPhoto(hash);
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
