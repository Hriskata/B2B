"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-parts";
import { initialFormState } from "@/lib/form-state";
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from "@/lib/photo-limits";
import { removePhotoAction, uploadPhotoAction } from "../manage-actions";
import { StatusConfirm } from "../inquiries/status-confirm";
import { StatusIcon } from "../inquiries/status-look";

export function PhotoForm({
  productId,
  src,
  uploaded,
  canEdit,
}: {
  productId: string;
  // The picture the site shows now, or null.
  src: string | null;
  // It was uploaded here, so it can be removed.
  uploaded: boolean;
  canEdit: boolean;
}) {
  const [state, action] = useActionState(uploadPhotoAction, initialFormState);
  // The server refuses a bigger request before the action runs, so check here.
  const [tooBig, setTooBig] = useState(false);
  return (
    <section aria-labelledby="photo" className="mb-8 flex max-w-md flex-col gap-4">
      <h2 id="photo">Снимка</h2>
      {src ? (
        <div className="photo-tile relative aspect-[4/3] w-full overflow-hidden">
          <Image src={src} alt="Текущата снимка" fill sizes="448px" className="object-contain p-2" />
        </div>
      ) : (
        <p className="text-sm text-secondary">Няма снимка: сайтът показва сива заготовка.</p>
      )}
      {canEdit && (
        <>
          <form action={action} className="flex flex-col gap-3">
            <FormMessage state={state} />
            <input type="hidden" name="productId" value={productId} />
            <label htmlFor="f-photo" className="font-medium">
              Нова снимка
            </label>
            <input
              id="f-photo"
              name="photo"
              type="file"
              accept={PHOTO_TYPES.join(",")}
              required
              className="input"
              aria-describedby="f-photo-hint"
              onChange={(e) => {
                const big = (e.target.files?.[0]?.size ?? 0) > MAX_PHOTO_BYTES;
                setTooBig(big);
                if (big) e.target.value = "";
              }}
            />
            <p id="f-photo-hint" className={`text-sm ${tooBig ? "text-ember-300" : "text-secondary"}`}>
              JPG, PNG или WebP до 5 MB. Фонът не се маха автоматично: най-добре изглежда снимка с прозрачен фон.
            </p>
            <SubmitButton>Качи снимката</SubmitButton>
          </form>
          {uploaded && (
            <StatusConfirm
              name="remove-photo"
              label={
                <>
                  <StatusIcon name="rejected" />
                  Махни снимката
                </>
              }
              className="btn-outline"
            >
              <form action={removePhotoAction} className="mt-2">
                <input type="hidden" name="productId" value={productId} />
                <button type="submit" className="btn btn-outline">
                  Да, махни снимката
                </button>
              </form>
            </StatusConfirm>
          )}
        </>
      )}
    </section>
  );
}
