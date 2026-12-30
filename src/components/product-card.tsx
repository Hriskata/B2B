import Link from "next/link";
import type { PublicProduct } from "@/lib/catalog";
import { getDict, localePath, type Lang } from "@/i18n";
import { productDescription } from "@/lib/product-text";
import { ProductImage } from "./product-image";
import { specSummary } from "./product-specs";

export function ProductCard({
  product,
  lang,
  suggestion = false,
}: {
  product: PublicProduct;
  lang: Lang;
  // Under a product page: one heading level lower, with an inquiry button.
  suggestion?: boolean;
}) {
  const Title = suggestion ? "h3" : "h2";
  const href = localePath(lang, `/products/${product.slug}`);
  return (
    <li className="card card-interactive flex flex-col overflow-hidden p-3">
      <Link href={href} className="block" aria-label={product.name}>
        <ProductImage
          sku={product.sku}
          imageHash={product.imageHash}
          alt={product.name}
          placeholder={getDict(lang).product.photoPlaceholder}
        />
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-2 pb-2 pt-4">
        <Title className="t-card-title">
          <Link href={href} className="text-primary hover:text-ember-300">
            {product.name}
          </Link>
        </Title>
        {product.sku && <p className="t-small text-secondary">{product.sku}</p>}
        <p className="text-sm text-secondary">
          {specSummary(product, lang) ?? productDescription(product, lang)}
        </p>
        {suggestion && (
          <Link
            href={localePath(lang, `/inquiry?product=${encodeURIComponent(product.slug)}`)}
            className="btn btn-secondary mt-auto w-fit"
            aria-label={`${getDict(lang).product.inquiry}: ${product.name}`}
          >
            {getDict(lang).product.inquiry}
          </Link>
        )}
      </div>
    </li>
  );
}
