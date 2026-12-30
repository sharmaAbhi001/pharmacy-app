"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { Select } from "@/components/ui/select";
import { calculatePurchase } from "@/lib/bill-math";
import { formatMoney, parseMoney } from "@/lib/money";
import { PURCHASE_METHODS, type PurchaseMethod } from "@/lib/options";
import { readImportFile } from "@/lib/read-file";
import type { PurchaseRow } from "@/server/purchases/service";
import { addPurchase, type PurchaseResult } from "../actions";

type MedicineOption = { brand: string; unit: string; unitsPerPack: number; gstRate: number };
const EMPTY: PurchaseRow = { medicine: "", batch: "", expiry: "", packs: "", free: "", rate: "", discount: "", mrp: "" };
const COLUMNS: { key: keyof PurchaseRow; title: string; width: string; hint?: string; numeric?: boolean }[] = [
  { key: "medicine", title: "Medicine", width: "20%" },
  { key: "batch", title: "Batch", width: "12%" },
  { key: "expiry", title: "Expiry", width: "12%", hint: "08/2028" },
  { key: "packs", title: "Packs", width: "8%", numeric: true },
  { key: "free", title: "Free", width: "7%", numeric: true },
  { key: "rate", title: "Rate (Rs)", width: "10%", numeric: true },
  { key: "discount", title: "Disc %", width: "7%", numeric: true },
  { key: "mrp", title: "MRP (Rs)", width: "10%", numeric: true },
];
const isBlank = (row: PurchaseRow) => Object.values(row).every((v) => !v.trim());

export function PurchaseForm({ medicines, suppliers, today }: { medicines: MedicineOption[]; suppliers: string[]; today: string }) {
  const start = { supplier: "", billNo: "", billDate: today, method: "DUE" as PurchaseMethod };
  const [head, setHead] = useState(start);
  const [rows, setRows] = useState<PurchaseRow[]>([{ ...EMPTY }, { ...EMPTY }, { ...EMPTY }]);
  const [result, setResult] = useState<PurchaseResult>({ status: "idle" });
  const [pending, run] = useTransition();
  const byName = new Map(medicines.map((m) => [m.brand.toLowerCase(), m]));

  const used = rows.map((row, index) => ({ row, index })).filter(({ row }) => !isBlank(row));
  const sums = calculatePurchase(
    rows.map((row) => ({
      packs: Number(row.packs) || 0,
      rate: parseMoney(row.rate) ?? 0,
      discountPercent: Number(row.discount) || 0,
      gstRate: byName.get(row.medicine.trim().toLowerCase())?.gstRate ?? 5,
    })),
  );
  // The server counts only filled rows, so its row numbers are turned back into the ones on screen.
  const problemAt = (index: number, field: keyof PurchaseRow) => {
    const sent = used.findIndex((u) => u.index === index);
    return sent < 0 ? undefined : result.problems?.find((p) => p.row === sent && p.field === field)?.message;
  };

  function change(index: number, key: keyof PurchaseRow, value: string) {
    setRows(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
    setResult({ status: "idle" });
  }

  async function importBill(file: File | undefined) {
    if (!file) return;
    try {
      const read = await readImportFile(file);
      setRows(
        read.map((r) => ({
          medicine: r.medicine, batch: r.batch, expiry: r.expiry, packs: r.quantity, free: r.free, rate: r.price, discount: r.discount, mrp: r.mrp,
        })),
      );
      setResult({ status: "success", message: `${read.length} rows read from the file. Check them, then save.` });
    } catch (error) {
      setResult({ status: "error", message: error instanceof Error ? error.message : "This file could not be read." });
    }
  }

  function save() {
    run(async () => {
      const saved = await addPurchase({ ...head, rows: used.map((u) => u.row) });
      setResult(saved);
      if (saved.status === "success") {
        setHead(start);
        setRows([{ ...EMPTY }, { ...EMPTY }, { ...EMPTY }]);
      }
    });
  }

  const missing = result.problems?.some((p) => p.message === "Not in your medicine list");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]">
        <Field label="Supplier" list="suppliers" autoComplete="off" value={head.supplier} onChange={(e) => setHead({ ...head, supplier: e.target.value })} error={result.fieldErrors?.supplier} />
        <Field label="Supplier’s bill number" value={head.billNo} onChange={(e) => setHead({ ...head, billNo: e.target.value })} error={result.fieldErrors?.billNo} />
        <Field label="Bill date" type="date" max={today} value={head.billDate} onChange={(e) => setHead({ ...head, billDate: e.target.value })} error={result.fieldErrors?.billDate} />
        <Select label="Payment" value={head.method} onChange={(e) => setHead({ ...head, method: e.target.value as PurchaseMethod })} options={PURCHASE_METHODS} />
      </div>
      <datalist id="suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="medicines">{medicines.map((m) => <option key={m.brand} value={m.brand} />)}</datalist>

      <div className="table-box mt-6">
        <table className="table min-w-[1060px] [&_td]:px-1.5 [&_th]:px-1.5">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" style={{ width: c.width }}>{c.title}</th>
              ))}
              <th scope="col" className="num">Amount</th>
              <th scope="col"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {COLUMNS.map((c) => {
                  const problem = problemAt(index, c.key);
                  const option = c.key === "medicine" ? byName.get(row.medicine.trim().toLowerCase()) : undefined;
                  return (
                    <td key={c.key} className="align-top">
                      <input
                        aria-label={`${c.title}, row ${index + 1}`}
                        aria-invalid={problem ? true : undefined}
                        list={c.key === "medicine" ? "medicines" : undefined}
                        autoComplete="off"
                        inputMode={c.numeric ? "decimal" : undefined}
                        placeholder={c.hint}
                        value={row[c.key]}
                        onChange={(e) => change(index, c.key, e.target.value)}
                        className={`min-h-11 w-full rounded-[7px] border bg-white px-2.5 ${problem ? "border-2 border-danger" : "border-edge"}`}
                      />
                      {problem && <p className="mt-1 text-[15px] leading-tight font-semibold text-danger">{problem}</p>}
                      {option && <p className="mt-0.5 text-[15px] leading-tight text-muted">Pack of {option.unitsPerPack}</p>}
                    </td>
                  );
                })}
                <td className="num align-top font-semibold"><span className="inline-block pt-2.5">{formatMoney(sums.items[index].amount)}</span></td>
                <td className="align-top">
                  <button
                    type="button"
                    aria-label={`Remove row ${index + 1}`}
                    onClick={() => setRows(rows.length > 1 ? rows.filter((_, i) => i !== index) : [{ ...EMPTY }])}
                    className="flex size-11 cursor-pointer items-center justify-center rounded-[7px] text-danger hover:bg-danger-bg"
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
        <div className="flex max-w-md flex-col items-start gap-3">
          <div className="flex flex-wrap gap-2.5">
            <Button type="button" look="secondary" onClick={() => setRows([...rows, { ...EMPTY }])}>
              Add row
            </Button>
            <label className="inline-flex min-h-12 cursor-pointer items-center rounded-[7px] border-[1.5px] border-leaf bg-white px-5 font-semibold text-leaf has-focus-visible:outline-3 has-focus-visible:outline-focus">
              Import supplier’s bill
              <input
                type="file"
                accept=".xlsx,.csv,.pdf"
                className="sr-only"
                onChange={(e) => {
                  importBill(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="text-[15px] text-muted">
            Packs means strips, bottles or tubes. Rate is before GST. Free packs are added to stock but not to the amount.
          </p>
        </div>
        <div className="w-full sm:w-80">
          <dl>
            <Line name="Before GST" value={formatMoney(sums.taxable)} />
            <Line name="GST" value={formatMoney(sums.gst)} />
            {sums.roundOff !== 0 && <Line name="Round off" value={formatMoney(sums.roundOff)} />}
            <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2.5 font-bold">
              <dt className="text-xl">Bill total</dt>
              <dd className="text-3xl">{formatMoney(sums.total)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-col gap-3">
            <FormMessage state={result} />
            {missing && (
              <Link href="/admin/medicines/new" target="_blank" className="font-semibold text-leaf underline">
                Add the missing medicine in a new tab
              </Link>
            )}
            <Button type="submit" disabled={pending || !used.length}>
              {pending ? "Saving" : "Save purchase"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

const Line = ({ name, value }: { name: string; value: string }) => (
  <div className="flex justify-between py-0.5">
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
);
