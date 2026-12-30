"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { FormMessage } from "@/components/ui/form-message";
import { formatExpiry } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import type { ImportField, ImportRow } from "@/lib/import-columns";
import { formatMoney } from "@/lib/money";
import { readImportFile } from "@/lib/read-file";
import type { ImportCheck } from "@/server/stock/import";
import { checkFile, saveFile } from "./actions";

const TITLES: Partial<Record<ImportField, string>> = {
  medicine: "Medicine", salt: "Salt", category: "Type", unit: "Unit", pack: "Pack size", batch: "Batch", expiry: "Expiry",
  quantity: "Quantity", mrp: "MRP", price: "Purchase price", gst: "GST", prescription: "Prescription", barcode: "Barcode",
};
const ALWAYS: ImportField[] = ["medicine", "batch", "expiry", "quantity", "mrp"];
const SHOWN = 50;

export function ImportScreen() {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [inPacks, setInPacks] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [check, setCheck] = useState<ImportCheck | null>(null);
  const [message, setMessage] = useState<FormState>({ status: "idle" });
  const [pending, start] = useTransition();

  const isPdf = /\.pdf$/i.test(fileName);

  function runCheck(next: ImportRow[], packs = inPacks) {
    start(async () => {
      const result = await checkFile(next, packs);
      if ("error" in result) {
        setCheck(null);
        setMessage({ status: "error", message: result.error });
      } else {
        setCheck(result);
        setMessage({ status: "idle" });
      }
    });
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setCheck(null);
    setRows([]);
    setShowAll(false);
    setMessage({ status: "idle" });
    try {
      const next = await readImportFile(file);
      setRows(next);
      runCheck(next);
    } catch (error) {
      setMessage({ status: "error", message: error instanceof Error ? error.message : "This file could not be read." });
    }
  }

  function save() {
    start(async () => {
      const result = await saveFile(rows, inPacks);
      setMessage(result);
      if (result.status === "success") {
        setRows([]);
        setCheck(null);
        setFileName("");
      }
    });
  }

  const badRows = check ? [...new Set(check.problems.map((p) => p.row))] : [];
  const columns = check
    ? (Object.keys(TITLES) as ImportField[]).filter((f) => ALWAYS.includes(f) || check.problems.some((p) => p.field === f))
    : [];
  const drop = (list: number[]) => {
    const next = rows.filter((_, i) => !list.includes(i));
    setRows(next);
    if (next.length) runCheck(next);
    else setCheck(null);
  };

  return (
    <div className="flex flex-col gap-8">
      <section
        className="flex flex-wrap items-center justify-between gap-5 rounded-xl border-2 border-dashed border-edge p-6"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files[0]);
        }}
      >
        <div className="grow basis-72">
          <p className="text-xl font-bold">{fileName || "Choose your stock file"}</p>
          <p className="text-muted">
            {rows.length ? `${rows.length} rows read. Drop another file here to replace it.` : "Excel (.xlsx), CSV or PDF. You can also drop the file here."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <label className="inline-flex min-h-12 cursor-pointer items-center rounded-[7px] bg-leaf px-5 font-semibold text-white has-focus-visible:outline-3 has-focus-visible:outline-focus">
            {fileName ? "Choose another file" : "Choose file"}
            <input
              type="file"
              accept=".xlsx,.csv,.pdf"
              className="sr-only"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <a href="/stock-sample.xlsx" download className="inline-flex min-h-12 items-center rounded-[7px] border-[1.5px] border-leaf px-5 font-semibold text-leaf">
            Download sample file
          </a>
        </div>
      </section>

      {!rows.length && message.status !== "success" && (
        <div className="max-w-[68ch] text-muted">
          <p className="mb-2 text-ink">
            Use this for one file with everything in your shop. For a new supplier’s bill, use <Link href="/admin/purchases/new" className="font-semibold text-leaf underline">Add stock</Link>.
          </p>
          <p>The quantity can be in single tablets or in strips. You choose which after the file is read. MRP and purchase price are for one pack.</p>
          <p className="mt-2">A PDF works when it was saved from billing software. A photo or scan of a page cannot be read.</p>
          <p className="mt-2">The quantity in the file replaces the quantity in the app. Batches that are not in the file stay as they are.</p>
        </div>
      )}

      <FormMessage state={message} />
      {message.status === "success" && (
        <div>
          <LinkButton href="/admin/stock">See stock by batch</LinkButton>
        </div>
      )}
      {pending && !check && <p role="status">Checking the file</p>}

      {rows.length > 0 && (
        <fieldset disabled={pending}>
          <legend className="text-xl font-bold">What does the quantity in this file count?</legend>
          <div className="mt-2 flex flex-wrap gap-x-8">
            {[
              { value: false, label: "Single tablets, bottles or tubes" },
              { value: true, label: "Strips or packs" },
            ].map((option) => (
              <label key={option.label} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name="count"
                  className="size-5 accent-leaf"
                  checked={inPacks === option.value}
                  onChange={() => {
                    setInPacks(option.value);
                    runCheck(rows, option.value);
                  }}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {rows.length > 0 && isPdf && (
        <p className="max-w-[68ch] rounded-xl bg-mist p-4 font-semibold">
          {rows.length} rows were read from the PDF. A PDF can be read wrongly, so compare the rows, batches and expiry dates with it before you save.
        </p>
      )}

      {check && badRows.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold">
            {badRows.length === 1 ? "Fix 1 row before you save" : `Fix ${badRows.length} rows before you save`}
          </h2>
          <p className="mt-1 mb-4 text-muted">Correct them here, or leave them out of this import.</p>
          <div className="table-box">
            <table className="table" style={{ minWidth: 120 + columns.length * 130 }}>
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  {columns.map((f) => (
                    <th key={f} scope="col">{TITLES[f]}</th>
                  ))}
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {badRows.slice(0, SHOWN).map((index) => (
                  <tr key={index}>
                    <th scope="row">{index + 1}</th>
                    {columns.map((field) => {
                      const problem = check.problems.find((p) => p.row === index && p.field === field);
                      return (
                        <td key={field} className="align-top">
                          <input
                            aria-label={`Row ${index + 1}, ${TITLES[field]}`}
                            aria-invalid={problem ? true : undefined}
                            value={rows[index]?.[field] ?? ""}
                            onChange={(e) => setRows(rows.map((r, i) => (i === index ? { ...r, [field]: e.target.value } : r)))}
                            className={`min-h-11 w-full rounded-[7px] border bg-white px-2.5 ${problem ? "border-2 border-danger" : "border-edge"}`}
                          />
                          {problem && <p className="mt-1 text-[15px] leading-tight font-semibold text-danger">{problem.message}</p>}
                        </td>
                      );
                    })}
                    <td className="align-top">
                      <button type="button" onClick={() => drop([index])} disabled={pending} className="min-h-11 cursor-pointer font-semibold text-leaf underline">
                        Leave out
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {badRows.length > SHOWN && <p className="mt-3 text-muted">Showing the first {SHOWN}. The rest appear after these are fixed.</p>}
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button type="button" onClick={() => runCheck(rows)} disabled={pending}>
              Check again
            </Button>
            <Button type="button" look="secondary" onClick={() => drop(badRows)} disabled={pending}>
              {badRows.length === 1 ? "Leave out this row" : `Leave out all ${badRows.length} rows`}
            </Button>
          </div>
        </section>
      )}

      {check && (
        <section>
          <h2 className="text-2xl font-bold">
            {check.changes.length === 0 ? "No changes found" : `${check.changes.length} ${check.changes.length === 1 ? "batch" : "batches"} will change`}
          </h2>
          {check.same > 0 && <p className="mt-1 text-muted">{check.same} already match the app.</p>}
          {check.changes.length > 0 && (
            <div className="table-box mt-4">
              <table className="table min-w-[720px]">
                <thead>
                  <tr>
                    <th scope="col">Medicine and batch</th>
                    <th scope="col">Expiry</th>
                    <th scope="col" className="num">MRP</th>
                    <th scope="col" className="num">Now</th>
                    <th scope="col" className="num">In the file</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {check.changes.slice(0, showAll ? undefined : SHOWN).map((c) => (
                    <tr key={`${c.medicine}|${c.batch}`}>
                      <th scope="row">{c.medicine}, {c.batch}</th>
                      <td>{formatExpiry(c.expiry)}</td>
                      <td className="num">{formatMoney(c.mrp)}</td>
                      <td className="num">{c.current ?? "Not listed"}</td>
                      <td className="num">{c.next}</td>
                      <td><ChangeChip current={c.current} next={c.next} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {check.changes.length > SHOWN && !showAll && (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <p className="text-muted">Showing {SHOWN} of {check.changes.length}</p>
              <Button type="button" look="secondary" onClick={() => setShowAll(true)}>
                Show all
              </Button>
            </div>
          )}
          <Button type="button" onClick={save} disabled={pending || badRows.length > 0} className="mt-5">
            {pending ? "Please wait" : "Save stock"}
          </Button>
        </section>
      )}
    </div>
  );
}

function ChangeChip({ current, next }: { current: number | null; next: number }) {
  if (current === null) return <Chip look="ok">New batch</Chip>;
  if (next === 0 && current > 0) return <Chip look="danger">Out of stock</Chip>;
  if (next === current) return <Chip look="ok">Price or expiry</Chip>;
  return next > current ? <Chip look="ok">{next - current} more</Chip> : <Chip look="warn">{current - next} fewer</Chip>;
}
