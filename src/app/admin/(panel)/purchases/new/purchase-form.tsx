"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { optionsFrom, Select } from "@/components/ui/select";
import { calculatePurchase } from "@/lib/bill-math";
import type { FormState } from "@/lib/form-state";
import { formatMoney, parseMoney } from "@/lib/money";
import { CATEGORIES, plural, PURCHASE_METHODS, type PurchaseMethod } from "@/lib/options";
import { readImportFile } from "@/lib/read-file";
import { findNames } from "@/lib/search";
import type { PurchaseRow } from "@/server/purchases/service";
import { addStock, type PurchaseResult } from "../actions";

type MedicineOption = { brand: string; salt: string; unit: string; unitsPerPack: number; gstRate: number };
type Row = Required<PurchaseRow>;
const EMPTY: Row = {
  medicine: "", batch: "", expiry: "", packs: "", free: "", rate: "", discount: "", mrp: "", salt: "", pack: "", category: "Tablets", prescription: "",
};
const isBlank = (row: Row) => !Object.entries(row).some(([key, value]) => key !== "category" && value.trim());
const keyOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export function PurchaseForm({ medicines, suppliers, today, isOwner }: { medicines: MedicineOption[]; suppliers: string[]; today: string; isOwner: boolean }) {
  const start = { supplier: "", billNo: "", billDate: today, method: "DUE" as PurchaseMethod };
  const [isShelf, setIsShelf] = useState(isOwner && !medicines.length);
  const [head, setHead] = useState(start);
  const [rows, setRows] = useState<Row[]>([EMPTY]);
  const [result, setResult] = useState<PurchaseResult>({ status: "idle" });
  const [fileNote, setFileNote] = useState<FormState | null>(null);
  const [pending, run] = useTransition();
  const byName = useMemo(() => new Map(medicines.map((m) => [keyOf(m.brand), m])), [medicines]);
  const names = useMemo(() => medicines.map((m) => ({ id: m.brand, brand: m.brand, salt: m.salt, text: `${m.brand} ${m.salt}` })), [medicines]);

  const used = rows.map((row, index) => ({ row, index })).filter(({ row }) => !isBlank(row));
  const sums = calculatePurchase(
    rows.map((row) => ({
      packs: Number(row.packs) || 0,
      rate: parseMoney(row.rate) ?? 0,
      discountPercent: Number(row.discount) || 0,
      gstRate: byName.get(keyOf(row.medicine))?.gstRate ?? 5,
    })),
  );
  // The server counts only filled rows, so its row numbers are turned back into the ones on screen.
  const problemsAt = (index: number) => {
    const sent = used.findIndex((u) => u.index === index);
    return Object.fromEntries((result.problems ?? []).filter((p) => sent >= 0 && p.row === sent).map((p) => [p.field, p.message]));
  };

  function change(index: number, values: Partial<Row>) {
    setRows(rows.map((r, i) => (i === index ? { ...r, ...values } : r)));
    setResult({ status: "idle" });
  }

  async function readBill(file: File | undefined) {
    if (!file) return;
    try {
      const read = await readImportFile(file);
      setRows(
        read.map((r) => ({
          medicine: r.medicine, batch: r.batch, expiry: r.expiry, packs: r.quantity, free: r.free, rate: r.price, discount: r.discount, mrp: r.mrp,
          salt: r.salt, pack: r.pack, category: r.category || "Tablets", prescription: r.prescription,
        })),
      );
      setResult({ status: "idle" });
      setFileNote({ status: "success", message: `${plural(read.length, "medicine")} read from the file. Check each one, then save.` });
    } catch (error) {
      setFileNote({ status: "error", message: error instanceof Error ? error.message : "This file could not be read." });
    }
  }

  function save() {
    run(async () => {
      try {
        const saved = await addStock({ ...head, rows: used.map((u) => u.row) }, isShelf);
        setResult(saved);
        if (saved.status === "success") {
          setHead(start);
          setRows([EMPTY]);
          setFileNote(null);
          window.scrollTo({ top: 0 });
        }
      } catch {
        setResult({ status: "error", message: "The connection dropped. Look in Medicines to see if this stock was added before you save again." });
      }
    });
  }

  const isSaved = result.status === "success";
  return (
    <form
      noValidate
      className="max-w-5xl"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {isSaved && (
        <div role="status" className="mb-7 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-ok-bg px-5 py-4 font-semibold text-leaf">
          <span className="grow">{result.message} You can sell it now.</span>
          <LinkButton href="/admin/billing">Sell medicine</LinkButton>
          <Link href="/admin/medicines" className="py-2 underline">See all medicines</Link>
        </div>
      )}

      {isOwner && (
        <fieldset className="mb-6">
          <legend className="mb-2 text-2xl font-bold">Where is this stock from?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice checked={!isShelf} onChange={() => setIsShelf(false)} title="A supplier’s bill" text="New medicines that came with a bill." />
            <Choice checked={isShelf} onChange={() => setIsShelf(true)} title="Already in my shop" text="On the shelf before you started this app." />
          </div>
        </fieldset>
      )}

      {!isShelf && (
        <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <Field label="Supplier" list="suppliers" autoComplete="off" value={head.supplier} onChange={(e) => setHead({ ...head, supplier: e.target.value })} error={result.fieldErrors?.supplier} />
          <Field label="Bill number" autoComplete="off" value={head.billNo} onChange={(e) => setHead({ ...head, billNo: e.target.value })} error={result.fieldErrors?.billNo} />
          <Field label="Bill date" type="date" max={today} value={head.billDate} onChange={(e) => setHead({ ...head, billDate: e.target.value })} error={result.fieldErrors?.billDate} />
          <Select label="Payment to supplier" value={head.method} onChange={(e) => setHead({ ...head, method: e.target.value as PurchaseMethod })} options={PURCHASE_METHODS} />
        </section>
      )}
      <datalist id="suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="medicines">{medicines.map((m) => <option key={m.brand} value={m.brand} />)}</datalist>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="text-2xl font-bold">Medicines</h2>
        <label className="inline-flex min-h-12 cursor-pointer items-center rounded-[7px] border-[1.5px] border-leaf bg-white px-5 font-semibold text-leaf has-focus-visible:outline-3 has-focus-visible:outline-focus">
          Fill from a PDF, Excel or CSV
          <input
            type="file"
            accept=".xlsx,.csv,.pdf"
            className="sr-only"
            onChange={(e) => {
              readBill(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {fileNote && <div className="mb-4"><FormMessage state={fileNote} /></div>}

      <ol className="flex flex-col gap-4">
        {rows.map((row, index) => (
          <Item
            key={index}
            number={index + 1}
            row={row}
            known={byName.get(keyOf(row.medicine))}
            similar={(name) => findNames(name, names).ids.slice(0, 3)}
            problems={problemsAt(index)}
            amount={sums.items[index].amount}
            onChange={(values) => change(index, values)}
            onRemove={rows.length > 1 || !isBlank(row) ? () => setRows(rows.length > 1 ? rows.filter((_, i) => i !== index) : [EMPTY]) : undefined}
          />
        ))}
      </ol>
      <Button type="button" look="secondary" className="mt-4 max-sm:w-full" onClick={() => setRows([...rows, EMPTY])}>
        Add another medicine
      </Button>

      <div className="mt-7 flex flex-col gap-4 border-t border-line pt-6 sm:ml-auto sm:w-96">
        <dl>
          <Line name="Before GST" value={formatMoney(sums.taxable)} />
          <Line name="GST" value={formatMoney(sums.gst)} />
          {sums.roundOff !== 0 && <Line name="Round off" value={formatMoney(sums.roundOff)} />}
          <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2.5 font-bold">
            <dt className="text-xl">{isShelf ? "Value of this stock" : "Bill total"}</dt>
            <dd className="text-3xl">{formatMoney(sums.total)}</dd>
          </div>
        </dl>
        {result.status === "error" && <FormMessage state={result.message ? result : { status: "error", message: "Some details above need a fix." }} />}
        <Button type="submit" disabled={pending || !used.length} className="min-h-14 text-lg">
          {pending ? "Saving" : "Save stock"}
        </Button>
      </div>

      {isOwner && (
        <p className="mt-9 border-t border-line pt-5 text-muted">
          Have your whole stock list in one file from another billing software?{" "}
          <Link href="/admin/import" className="font-semibold text-leaf underline">Import the full list</Link>
        </p>
      )}
    </form>
  );
}

function Item({
  number, row, known, similar, problems, amount, onChange, onRemove,
}: {
  number: number;
  row: Row;
  known: MedicineOption | undefined;
  similar: (name: string) => string[];
  problems: Partial<Record<keyof Row, string>>;
  amount: number;
  onChange: (values: Partial<Row>) => void;
  onRemove?: () => void;
}) {
  const [showMore, setShowMore] = useState(false);
  // The questions for a new medicine appear once the name is complete, not at the first letter.
  const [isTyping, setIsTyping] = useState(false);
  const name = row.medicine.trim();
  const isNew = name !== "" && !known && !isTyping;
  const guesses = isNew ? similar(name) : [];
  const count = known?.unitsPerPack ?? (Number(row.pack) || 0);
  const pack = count > 1 ? "strips" : (count === 1 ? "bottles or tubes" : "strips or bottles");
  const one = count > 1 ? "strip" : count === 1 ? "piece" : "strip or bottle";
  const units = count * ((Number(row.packs) || 0) + (Number(row.free) || 0));
  const more = showMore || row.free !== "" || row.discount !== "" || problems.free || problems.discount;
  const input = (key: keyof Row, label: string, extra: Partial<React.ComponentProps<typeof Field>> = {}) => (
    <Field label={label} autoComplete="off" value={row[key]} error={problems[key]} onChange={(e) => onChange({ [key]: e.target.value })} {...extra} />
  );
  return (
    <li className="rounded-xl border border-edge p-4 sm:p-5">
      <div className="flex items-end gap-3">
        <Field
          label={`Medicine ${number}`}
          list="medicines"
          autoComplete="off"
          placeholder="Type the name on the strip"
          value={row.medicine}
          error={problems.medicine}
          onFocus={() => setIsTyping(true)}
          onBlur={() => setIsTyping(false)}
          onChange={(e) => onChange({ medicine: e.target.value })}
          className="grow"
        />
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Remove medicine ${number}`} className="min-h-12 shrink-0 cursor-pointer px-2 font-semibold text-danger underline">
            Remove
          </button>
        )}
      </div>
      {known && <p className="mt-1.5 text-[15px] text-muted">In your list: {known.salt}, pack of {plural(known.unitsPerPack, known.unit)}</p>}

      {isNew && (
        <div className="mt-4 rounded-lg bg-mist p-4">
          <p className="font-bold">This is a new medicine. Fill these once.</p>
          {guesses.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-x-4">
              Or did you mean
              {guesses.map((g) => (
                <button key={g} type="button" onClick={() => onChange({ medicine: g })} className="min-h-11 cursor-pointer font-semibold text-leaf underline">
                  {g}
                </button>
              ))}
            </p>
          )}
          <div className="mt-3 grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
            {input("salt", "Salt", { placeholder: "Paracetamol 650 mg" })}
            <Select label="Type" value={CATEGORIES.find((c) => c === row.category) ?? "Tablets"} onChange={(e) => onChange({ category: e.target.value })} options={optionsFrom(CATEGORIES)} />
            {input("pack", "How many in 1 pack", { inputMode: "numeric", hint: "15 for a strip of 15, 1 for a bottle" })}
          </div>
          <Check label="Needs a doctor’s prescription" hint="There is a red line on the strip" checked={/^(y|yes|true|1)$/i.test(row.prescription)} onChange={(e) => onChange({ prescription: e.target.checked ? "Yes" : "" })} />
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-5">
        {input("batch", "Batch number")}
        {input("expiry", "Expiry", { placeholder: "08/2028" })}
        {input("packs", `How many ${pack}`, { inputMode: "numeric", hint: units && count > 1 ? `${units} ${known?.unit ?? "tablet"}s in all` : undefined })}
        {input("rate", `Buying price of 1 ${one}`, { inputMode: "decimal", hint: "Before GST" })}
        {input("mrp", `MRP of 1 ${one}`, { inputMode: "decimal" })}
        {more && input("free", "Free packs", { inputMode: "numeric" })}
        {more && input("discount", "Discount (%)", { inputMode: "decimal" })}
      </div>
      <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        {more ? <span /> : (
          <button type="button" onClick={() => setShowMore(true)} className="min-h-11 cursor-pointer font-semibold text-leaf underline">
            Free packs or discount
          </button>
        )}
        {amount > 0 && <p className="font-semibold">{formatMoney(amount)}</p>}
      </div>
    </li>
  );
}

const Choice = ({ title, text, ...props }: { title: string; text: string; checked: boolean; onChange: () => void }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-edge p-4 has-checked:border-leaf has-checked:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-focus">
    <input type="radio" name="from" className="mt-1 size-5 shrink-0 accent-leaf" {...props} />
    <span>
      <span className="block text-lg leading-snug font-bold">{title}</span>
      <span className="text-muted">{text}</span>
    </span>
  </label>
);

const Line = ({ name, value }: { name: string; value: string }) => (
  <div className="flex justify-between py-0.5">
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
);
