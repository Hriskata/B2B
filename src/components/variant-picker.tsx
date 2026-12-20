"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import { LAYOUT_VARIANT_IMAGES, type LayoutVariant } from "@/lib/layout-variant";

// The variant choice on the product page: radio buttons switch the picture
// (1 for standard, 2 for crossed), and the choice goes along to the inquiry.
export function VariantPicker({
  variants,
  names,
  legend,
  inquiryHref,
  inquiryLabel,
}: {
  variants: LayoutVariant[];
  names: Record<LayoutVariant, string>;
  legend: string;
  // Without the layout; the chosen one is added to the address.
  inquiryHref: string;
  inquiryLabel: string;
}) {
  const name = useId();
  const [chosen, setChosen] = useState<LayoutVariant>(variants[0]);
  const image = LAYOUT_VARIANT_IMAGES[chosen];
  const href = `${inquiryHref}${inquiryHref.includes("?") ? "&" : "?"}layout=${chosen}`;
  return (
    <>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">{legend}</legend>
        {variants.length > 1 && (
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {variants.map((v) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={name}
                  value={v}
                  checked={chosen === v}
                  onChange={() => setChosen(v)}
                />
                {names[v]}
              </label>
            ))}
          </div>
        )}
        <figure className="image-tile max-w-md p-2">
          <Image
            src={image.src}
            width={image.width}
            height={image.height}
            alt={names[chosen]}
            sizes="(min-width: 640px) 448px, 100vw"
            className="h-auto w-full"
          />
          <figcaption className="pt-1 text-center text-xs text-black/70">{names[chosen]}</figcaption>
        </figure>
      </fieldset>
      <Link href={href} className="btn btn-primary w-fit">
        {inquiryLabel}
      </Link>
    </>
  );
}
