"use client";

import { startTransition, useActionState, useState } from "react";
import { HeroArt } from "@/components/site/product-art";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import { siteText } from "@/lib/site-text";
import { PRESETS, themeOf } from "@/lib/theme";
import type { Design } from "@/server/shop/design";
import { changeDesign } from "./actions";

type Picture = { blob: Blob; url: string } | "removed" | null;
const SIZES = { logo: { width: 480, height: 240, type: "image/png" }, hero: { width: 1200, height: 1000, type: "image/jpeg" } };

// Makes the picture small enough for a fast page. Drawing it again also
// removes the location that phones save inside photos.
async function shrink(file: File, kind: keyof typeof SIZES): Promise<Blob> {
  const { width, height, type } = SIZES[kind];
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, width / image.width, height / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  if (type === "image/jpeg") {
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), type, 0.82));
}

export function DesignForm({ design, shopName }: { design: Design; shopName: string }) {
  const [state, action, pending] = useActionState(changeDesign, idle);
  const [now, setNow] = useState(design);
  const [logo, setLogo] = useState<Picture>(null);
  const [hero, setHero] = useState<Picture>(null);
  const [badPicture, setBadPicture] = useState("");
  const isPreset = PRESETS.some((p) => p.color === now.color && p.accent === now.accent);
  const [isOwn, setIsOwn] = useState(!isPreset);
  const set = (values: Partial<Design>) => setNow({ ...now, ...values });
  const shown = (picture: Picture, saved: string | null) => (picture === "removed" ? null : (picture?.url ?? saved));
  const logoUrl = shown(logo, design.logo);
  const heroUrl = shown(hero, design.hero);

  async function choose(kind: keyof typeof SIZES, file: File | undefined) {
    if (!file) return;
    setBadPicture("");
    try {
      const blob = await shrink(file, kind);
      (kind === "logo" ? setLogo : setHero)({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setBadPicture("This picture could not be opened. Choose a JPG or PNG.");
    }
  }

  const text = (name: "notice" | "noticeHi" | "heroTitle" | "heroTitleHi" | "heroText" | "heroTextHi", label: string, extra: { hint?: string; placeholder?: string; lang?: string } = {}) => (
    <Field label={label} name={name} value={now[name]} onChange={(e) => set({ [name]: e.target.value })} error={state.fieldErrors?.[name]} {...extra} />
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_440px]">
      <section aria-label="Preview" className="top-6 xl:sticky xl:order-2">
        <h2 className="mb-3 text-2xl font-bold">How it will look</h2>
        <Preview design={now} shopName={shopName} logo={logoUrl} hero={heroUrl} />
      </section>

      <form
        noValidate
        className="flex min-w-0 flex-col gap-10"
        // Sent by hand, because React empties a form after its own "action" and the chosen colour would jump back.
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          for (const [name, picture] of [["logo", logo], ["hero", hero]] as const) {
            if (picture === "removed") form.set(`${name}Removed`, "1");
            else if (picture) form.set(name, picture.blob, name);
          }
          startTransition(() => action(form));
        }}
      >
        <input type="hidden" name="color" value={now.color} />
        <input type="hidden" name="accent" value={now.accent} />
        <fieldset className="min-w-0">
          <legend className="mb-3 text-2xl font-bold">Colours</legend>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(155px,1fr))] gap-3">
            {PRESETS.map((p) => (
              <Swatch
                key={p.name}
                {...p}
                checked={!isOwn && p.color === now.color && p.accent === now.accent}
                onChange={() => {
                  setIsOwn(false);
                  set({ color: p.color, accent: p.accent });
                }}
              />
            ))}
          </div>
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold">
            <input type="radio" name="preset" checked={isOwn} onChange={() => setIsOwn(true)} className="size-5 accent-leaf" />
            My own colours
          </label>
          {isOwn && (
            <div className="mt-2 flex flex-wrap gap-x-8 gap-y-4">
              <ColorField label="Main colour" value={now.color} onChange={(color) => set({ color })} />
              <ColorField label="Button colour" value={now.accent} onChange={(accent) => set({ accent })} />
              <p className="w-full text-[15px] text-muted">A light main colour is made a little darker, so white text on it can be read.</p>
            </div>
          )}
        </fieldset>

        <section>
          <h2 className="mb-3 text-2xl font-bold">Logo and picture</h2>
          <div className="flex flex-col gap-5">
            <PictureField label="Logo" hint="PNG with a clear background looks best. Without one, a plain cross is shown." url={logoUrl} error={state.fieldErrors?.logo} onChoose={(f) => choose("logo", f)} onRemove={() => setLogo("removed")} />
            <PictureField label="Banner picture" hint="A photo of your shop or counter. Without one, a drawing is shown." url={heroUrl} error={state.fieldErrors?.hero} onChoose={(f) => choose("hero", f)} onRemove={() => setHero("removed")} />
          </div>
          {badPicture && <p role="alert" className="mt-3 font-semibold text-danger">{badPicture}</p>}
        </section>

        <section>
          <h2 className="text-2xl font-bold">Your words</h2>
          <p className="mt-1 mb-4 text-muted">Leave a box empty to use the standard text.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("heroTitle", "Heading in English", { placeholder: siteText.en.heroTitle })}
            {text("heroTitleHi", "Heading in Hindi", { placeholder: siteText.hi.heroTitle, lang: "hi" })}
            {text("heroText", "Text below it in English", { placeholder: siteText.en.heroText })}
            {text("heroTextHi", "Text below it in Hindi", { placeholder: siteText.hi.heroText, lang: "hi" })}
            {text("notice", "Notice at the top in English", { hint: "For example, a holiday or home delivery" })}
            {text("noticeHi", "Notice at the top in Hindi", { lang: "hi" })}
          </div>
        </section>

        <div className="flex flex-col items-start gap-4">
          <FormMessage state={state.status === "error" && !state.message ? { status: "error", message: "Some details above need a fix." } : state} />
          <Button type="submit" disabled={pending} className="min-h-14 px-8 text-lg">{pending ? "Saving" : "Save design"}</Button>
        </div>
      </form>
    </div>
  );
}

function Preview({ design, shopName, logo, hero }: { design: Design; shopName: string; logo: string | null; hero: string | null }) {
  return (
    <div style={themeOf(design.color, design.accent) as React.CSSProperties} className="overflow-hidden rounded-xl border border-edge bg-white text-ink">
      {design.notice && <p className="bg-leaf-dark px-3 py-1.5 text-center text-[13px] text-white">{design.notice}</p>}
      <div className="flex items-center gap-2.5 bg-leaf px-4 py-3 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small preview */}
        {logo && <img src={logo} alt="" className="h-9 max-w-24 rounded-md bg-white object-contain p-0.5" />}
        <span className="min-w-0 truncate text-lg font-bold">{shopName}</span>
        <span className="ml-auto rounded-full bg-accent px-3 py-1 text-[15px] font-bold text-on-accent">Search</span>
      </div>
      <div className="p-3">
        <div className="grid grid-cols-[1.2fr_1fr] overflow-hidden rounded-2xl bg-leaf text-white">
          <div className="flex flex-col items-start justify-center p-4">
            <p className="text-xl leading-tight font-bold text-balance">{design.heroTitle || siteText.en.heroTitle}</p>
            <p className="mt-1.5 text-[13px] leading-snug text-leaf-soft">{design.heroText || siteText.en.heroText}</p>
            <span className="mt-3 rounded-full bg-accent px-3.5 py-1.5 text-[13px] font-bold text-on-accent">{siteText.en.seeAll}</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small preview */}
          {hero ? <img src={hero} alt="" className="h-full max-h-60 w-full object-cover" /> : <HeroArt className="h-auto w-full self-end" />}
        </div>
      </div>
    </div>
  );
}

const Swatch = ({ name, color, accent, ...props }: { name: string; color: string; accent: string; checked: boolean; onChange: () => void }) => (
  <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-edge px-3.5 font-semibold has-checked:border-2 has-checked:border-leaf has-checked:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-focus">
    <input type="radio" name="preset" className="size-5 shrink-0 accent-leaf" {...props} />
    <span aria-hidden="true" className="flex">
      <span className="size-7 rounded-full" style={{ background: color }} />
      <span className="-ml-2 size-7 rounded-full border-2 border-white" style={{ background: accent }} />
    </span>
    {name}
  </label>
);

const ColorField = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <label className="flex items-center gap-3 font-semibold">
    <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-12 w-16 cursor-pointer rounded-md border border-edge bg-white p-1" />
    {label}
  </label>
);

const PictureField = ({ label, hint, url, error, onChoose, onRemove }: { label: string; hint: string; url: string | null; error?: string; onChoose: (file: File | undefined) => void; onRemove: () => void }) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
    <div className="flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-mist text-[15px] text-muted">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small preview */}
      {url ? <img src={url} alt={label} className="max-h-full max-w-full object-contain" /> : "None yet"}
    </div>
    <div className="min-w-0 grow basis-56">
      <p className="font-semibold">{label}</p>
      <p className="text-[15px] text-muted">{hint}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-[7px] border-[1.5px] border-leaf bg-white px-4 font-semibold text-leaf has-focus-visible:outline-3 has-focus-visible:outline-focus">
          {url ? "Change" : "Choose"} <span className="sr-only">{label}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              onChoose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {url && <button type="button" onClick={onRemove} className="min-h-11 cursor-pointer font-semibold text-danger underline">Remove</button>}
      </div>
      {error && <p role="alert" className="mt-1 font-semibold text-danger">{error}</p>}
    </div>
  </div>
);
