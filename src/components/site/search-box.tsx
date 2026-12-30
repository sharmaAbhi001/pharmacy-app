"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Suggestions } from "@/app/medicine-search/route";
import { MedicineName } from "@/components/medicine-name";
import { formatMoney } from "@/lib/money";
import { pathOf, siteText, type Lang } from "@/lib/site-text";
import { StockLabel } from "./stock-label";

// The search field of the website. Matching medicines and their stock show below it
// while typing. Without JavaScript it is still a normal field in a normal form.
export function SearchBox({ lang, start = "", className }: { lang: Lang; start?: string; className: string }) {
  const t = siteText[lang];
  const [text, setText] = useState(start);
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<{ q: string; found: Suggestions } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const q = text.trim();
  const isShort = q.length < 2;

  useEffect(() => {
    if (!open || isShort) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/medicine-search?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        const found: Suggestions | null = response.ok ? await response.json() : null;
        if (found && !stop.signal.aborted) setAnswer({ q, found });
      } catch {
        // The search button still works when this request does not.
      }
    }, 200);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [q, open, isShort]);

  const found = open && !isShort ? answer?.found : undefined;
  return (
    <div
      ref={box}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <input
        name="q"
        type="search"
        aria-label={t.searchLabel}
        autoComplete="off"
        value={text}
        placeholder={t.searchHint}
        onFocus={(e) => {
          if (e.target.value !== start) setOpen(true);
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        className={className}
      />
      <p role="status" className="sr-only">
        {found && answer?.q === q ? (found.total ? t.foundCount(found.total) : t.noMatch) : ""}
      </p>
      {found && (
        <div className="absolute inset-x-0 top-full z-10 mt-1.5 overflow-hidden rounded-xl border border-edge bg-white text-ink shadow-[0_12px_32px_rgb(18_51_42/0.22)]">
          {found.how !== "exact" && found.rows.length > 0 && <p className="bg-mist px-4 py-2.5 text-[15px]">{t.guess[found.how](answer!.q, found.salt)}</p>}
          <ul>
            {found.rows.map((m) => (
              <li key={m.id} className="border-b border-line last:border-b-0">
                <Link
                  href={`${pathOf(lang, "medicines")}?q=${encodeURIComponent(m.brand)}`}
                  onClick={() => {
                    setText(m.brand);
                    setOpen(false);
                  }}
                  className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 no-underline hover:bg-mist"
                >
                  <MedicineName brand={m.brand} detail={m.mrp === null ? m.salt : `${formatMoney(m.mrp)}, ${t.packOf(m.unitsPerPack, m.unit)}`} needsPrescription={m.needsPrescription} prescriptionText={t.needsPrescription} />
                  <span className="shrink-0"><StockLabel medicine={m} t={t} /></span>
                </Link>
              </li>
            ))}
          </ul>
          {!found.rows.length && <p className="px-4 py-4">{t.noMatch} {t.noMatchHelp}</p>}
          {found.total > found.rows.length && (
            <button type="submit" onClick={() => setOpen(false)} className="min-h-12 w-full cursor-pointer border-t border-line px-4 text-left font-semibold text-leaf underline">
              {t.seeResults(found.total)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
