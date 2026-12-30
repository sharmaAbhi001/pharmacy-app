"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import type { PharmacistRow } from "@/server/shop/service";
import { changePharmacist, removePharmacist } from "./actions";

// Cuts the photo to 4:5 and makes it small, so the page stays fast.
// Drawing it again also removes the location that phones save inside photos.
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const [width, height] = [480, 600];
  const scale = Math.max(width / image.width, height / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(
    image,
    (width - image.width * scale) / 2,
    (height - image.height * scale) / 4,
    image.width * scale,
    image.height * scale,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/jpeg", 0.85),
  );
}

export function PharmacistForm({ pharmacist }: { pharmacist?: PharmacistRow }) {
  const [state, action, pending] = useActionState(changePharmacist, idle);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [removing, setRemoving] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(photo?.url ?? ""), [photo]);

  const saved = pharmacist?.photoVersion ? `/admin/pharmacist-photo/${pharmacist.id}?v=${pharmacist.photoVersion}` : null;
  const shown = photo?.url ?? saved;
  const values = state.values;
  const isOn = (name: "photoConsent" | "isShown", start: boolean) => (values ? name in values : start);

  async function choose(file: File | undefined) {
    if (!file) return;
    setPhotoError("");
    try {
      const blob = await shrink(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setPhotoError("This photo could not be opened. Choose a JPG or PNG.");
    }
  }

  return (
    <section className="rounded-xl bg-mist p-6">
      <h2 className="mb-4 text-2xl font-bold">{pharmacist ? pharmacist.name : "Add a pharmacist"}</h2>
      <form
        action={(form) => {
          if (photo) form.set("photo", photo.blob, "photo.jpg");
          action(form);
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        {pharmacist && <input type="hidden" name="id" value={pharmacist.id} />}
        <div className="flex flex-wrap items-end gap-4">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- already small, and served from the database
            <img src={shown} alt={`Photo of ${pharmacist?.name ?? "the pharmacist"}`} className="aspect-[4/5] w-28 rounded-lg object-cover" />
          ) : (
            <div className="flex aspect-[4/5] w-28 items-center justify-center rounded-lg bg-[#c9dcd1] text-[15px]">No photo yet</div>
          )}
          <label className="inline-flex min-h-12 cursor-pointer items-center rounded-[7px] border-[1.5px] border-leaf bg-white px-5 font-semibold text-leaf has-focus-visible:outline-3 has-focus-visible:outline-focus">
            Choose photo
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
        </div>
        {(photoError || state.fieldErrors?.photo) && (
          <p role="alert" className="font-semibold text-danger">
            {photoError || state.fieldErrors?.photo}
          </p>
        )}
        <Field label="Full name" name="name" defaultValue={values?.name ?? pharmacist?.name} error={state.fieldErrors?.name} />
        <Field
          label="Registration number"
          name="regNumber"
          defaultValue={values?.regNumber ?? pharmacist?.regNumber}
          error={state.fieldErrors?.regNumber}
        />
        <div>
          <Check
            label="The pharmacist agrees to show this photo"
            hint="The photo stays off the website until this is ticked."
            name="photoConsent"
            defaultChecked={isOn("photoConsent", pharmacist?.photoConsent ?? false)}
          />
          <Check label="Show on website" name="isShown" defaultChecked={isOn("isShown", pharmacist?.isShown ?? true)} />
        </div>
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" disabled={pending}>
            {pharmacist ? "Save pharmacist" : "Add pharmacist"}
          </Button>
          {pharmacist && !removing && (
            <Button type="button" look="secondary" onClick={() => setRemoving(true)}>
              Remove
            </Button>
          )}
        </div>
      </form>
      {pharmacist && removing && (
        <form action={removePharmacist} className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <input type="hidden" name="id" value={pharmacist.id} />
          <p className="w-full font-semibold">Remove {pharmacist.name}? The photo is deleted too.</p>
          <Button type="submit">Yes, remove</Button>
          <Button type="button" look="secondary" onClick={() => setRemoving(false)}>
            Keep
          </Button>
        </form>
      )}
    </section>
  );
}
