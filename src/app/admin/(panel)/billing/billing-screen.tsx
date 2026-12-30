"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MedicineName } from "@/components/medicine-name";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { calculateBill, lineAmount } from "@/lib/bill-math";
import { formatExpiry } from "@/lib/dates";
import { formatMoney, parseMoney } from "@/lib/money";
import { PAY_KEYS, PAY_METHODS, type PayMethod } from "@/lib/options";
import type { SellableMedicine } from "@/server/billing/service";
import { saveBill } from "./actions";
import { findMedicines, useSearch } from "./use-search";

type CartLine = { medicine: SellableMedicine; batchId: string; qty: string };
type Bill = {
  lines: CartLine[];
  customerName: string;
  customerPhone: string;
  doctorName: string;
  method: PayMethod;
  discount: string;
  cashGiven: string;
};
const EMPTY: Bill = { lines: [], customerName: "", customerPhone: "", doctorName: "", method: "CASH", discount: "", cashGiven: "" };

const batchOf = (line: CartLine) => line.medicine.batches.find((b) => b.id === line.batchId)!;
const wholeQty = (text: string) => (/^\d{1,7}$/.test(text.trim()) ? Number(text) : 0);

export function BillingScreen() {
  const [bill, setBill] = useState<Bill>(EMPTY);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ id: string; number: number } | null>(null);
  const [pending, start] = useTransition();
  const searchBox = useRef<HTMLInputElement>(null);
  // One key for each bill. If the internet drops during a save and Save is
  // pressed again, the server knows it is the same bill.
  const billKey = useRef<string | null>(null);
  const search = useSearch(query);

  const change = (values: Partial<Bill>) => {
    setBill((b) => ({ ...b, ...values }));
    setError("");
  };

  function add(medicine: SellableMedicine) {
    if (!medicine.batches.length) return;
    setSaved(null);
    setError("");
    setQuery("");
    searchBox.current?.focus();
    setBill((b) => {
      const lines = [...b.lines];
      // Adding the same medicine again fills the first batch, then goes on to the next one.
      for (const batch of medicine.batches) {
        const at = lines.findIndex((l) => l.batchId === batch.id);
        if (at < 0) {
          const qty = Math.min(medicine.unitsPerPack, batch.quantity);
          return { ...b, lines: [...lines, { medicine, batchId: batch.id, qty: String(qty) }] };
        }
        const qty = wholeQty(lines[at].qty);
        if (qty < batch.quantity) {
          lines[at] = { ...lines[at], qty: String(Math.min(qty + medicine.unitsPerPack, batch.quantity)) };
          return { ...b, lines };
        }
      }
      return b;
    });
  }

  const setLine = (index: number, values: Partial<CartLine>) =>
    change({ lines: bill.lines.map((l, i) => (i === index ? { ...l, ...values } : l)) });

  // A scanner types the code very fast and presses Enter, often before the
  // list has loaded. So Enter always asks the server for exactly what is in the box.
  async function addFirst() {
    const q = query.trim();
    if (!q) return;
    try {
      const rows = search?.q === q && !search.failed ? search.rows : await findMedicines(q);
      const match = rows.find((m) => m.exactBarcode) ?? rows.find((m) => !m.sameSalt && m.batches.length) ?? null;
      if (match?.batches.length) add(match);
      else setError(rows.length ? "This medicine is out of stock." : "No medicine matches this search.");
    } catch {
      setError("The search did not work. Check your internet connection.");
    }
  }

  const discountPercent = bill.discount.trim() ? Number(bill.discount) : 0;
  const discountOk = discountPercent >= 0 && discountPercent <= 100;
  const sums = calculateBill(
    bill.lines.map((l) => ({
      mrp: batchOf(l).mrp,
      unitsPerPack: l.medicine.unitsPerPack,
      qty: wholeQty(l.qty),
      gstRate: l.medicine.gstRate,
    })),
    discountOk ? discountPercent : 0,
  );
  const problemOf = (line: CartLine) => {
    const qty = wholeQty(line.qty);
    if (qty < 1) return "Enter 1 or more";
    return qty > batchOf(line).quantity ? `Only ${batchOf(line).quantity} left` : "";
  };
  const needsDoctor = bill.lines.some((l) => l.medicine.needsPrescription);
  const given = parseMoney(bill.cashGiven) ?? 0;

  function save() {
    if (pending) return;
    const problem = !bill.lines.length
      ? "Add a medicine first."
      : bill.lines.some(problemOf)
        ? "Fix the quantity marked in red."
        : !discountOk
          ? "Discount must be from 0 to 100."
          : needsDoctor && !bill.doctorName.trim()
            ? "Enter the doctor’s name."
            : bill.method === "DUE" && (!bill.customerName.trim() || !bill.customerPhone.trim())
              ? "Enter the customer’s name and phone number to pay later."
              : "";
    if (problem) return setError(problem);
    billKey.current ??= crypto.randomUUID();
    const input = {
      key: billKey.current,
      items: bill.lines.map((l) => ({ batchId: l.batchId, qty: wholeQty(l.qty) })),
      discountPercent,
      method: bill.method,
      customerName: bill.customerName,
      customerPhone: bill.customerPhone,
      doctorName: needsDoctor ? bill.doctorName : "",
      expectedTotal: sums.total,
    };
    start(async () => {
      try {
        const result = await saveBill(input);
        if (!result.saved) return setError(result.message ?? "The bill was not saved. Try again.");
        billKey.current = null;
        setSaved(result.saved);
        setBill(EMPTY);
        setError("");
        searchBox.current?.focus();
      } catch {
        setError("The connection dropped. Press Save bill again. It will not be saved twice.");
      }
    });
  }

  const nextMethod = () => change({ method: PAY_KEYS[(PAY_KEYS.indexOf(bill.method) + 1) % PAY_KEYS.length] });
  const shortcuts = useRef<Record<string, () => void>>({});
  useEffect(() => {
    shortcuts.current = { F2: () => searchBox.current?.focus(), F4: nextMethod, F9: save };
  });
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const run = shortcuts.current[event.key];
      if (!run || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) run();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  return (
    <>
      {saved && (
        <div role="status" className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-ok-bg px-5 py-3.5 font-semibold text-leaf">
          <span className="grow">Bill {saved.number} saved. Stock is updated here and on the website.</span>
          <a href={`/admin/print/${saved.id}`} target="_blank" className="inline-flex min-h-12 items-center rounded-[7px] bg-leaf px-5 text-white">
            Print bill
          </a>
        </div>
      )}
      <div className="flex flex-col items-start gap-7 xl:flex-row">
        <div className="w-full min-w-0 grow">
          <label htmlFor="find" className="font-semibold">
            Scan barcode or type a medicine or salt name
          </label>
          <input
            id="find"
            ref={searchBox}
            type="search"
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              addFirst();
            }}
            className="mt-1 min-h-14 w-full rounded-[7px] border-2 border-leaf bg-white px-3.5 text-xl"
          />
          {search && (
            <ul aria-label="Search results" className="mt-1.5 overflow-hidden rounded-lg border border-edge">
              {search.rows.map((m) => (
                <li key={m.id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    disabled={!m.batches.length}
                    onClick={() => add(m)}
                    className="flex min-h-14 w-full cursor-pointer flex-wrap items-center gap-x-5 gap-y-1 bg-white px-3.5 py-2 text-left hover:bg-mist disabled:cursor-not-allowed"
                  >
                    <span className="grow basis-60">
                      <MedicineName brand={m.brand} detail={m.sameSalt ? `Same salt: ${m.salt}` : m.salt} needsPrescription={m.needsPrescription} />
                    </span>
                    {m.rack && <span className="text-muted">Rack {m.rack}</span>}
                    {m.batches[0] && (
                      <span>
                        {formatMoney(lineAmount(m.batches[0].mrp, m.unitsPerPack, 1))} per {m.unit}
                      </span>
                    )}
                    <StockChip count={m.batches.reduce((n, b) => n + b.quantity, 0)} />
                  </button>
                </li>
              ))}
              {!search.rows.length && (
                <li className="p-4">
                  {search.failed ? "The search did not work. Check your internet connection." : "No medicine matches this search. Check the spelling."}
                </li>
              )}
            </ul>
          )}

          {bill.lines.length > 0 ? (
            <div className="table-box mt-5">
              <table className="table min-w-[600px]">
                <thead>
                  <tr>
                    <th scope="col">Medicine</th>
                    <th scope="col">Batch and expiry</th>
                    <th scope="col">Quantity</th>
                    <th scope="col" className="num">Amount</th>
                    <th scope="col"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {bill.lines.map((line, index) => {
                    const { medicine } = line;
                    const batch = batchOf(line);
                    const problem = problemOf(line);
                    const taken = bill.lines.filter((l) => l !== line).map((l) => l.batchId);
                    return (
                      <tr key={line.batchId}>
                        <th scope="row" className="font-normal">
                          <MedicineName
                            brand={medicine.brand}
                            detail={`${formatMoney(lineAmount(batch.mrp, medicine.unitsPerPack, 1))} per ${medicine.unit}`}
                            needsPrescription={medicine.needsPrescription}
                          />
                        </th>
                        <td>
                          <select
                            aria-label={`Batch of ${medicine.brand}`}
                            value={line.batchId}
                            onChange={(e) => setLine(index, { batchId: e.target.value })}
                            className="min-h-11 w-full min-w-28 rounded-[7px] border border-edge bg-white px-2"
                          >
                            {medicine.batches.filter((b) => !taken.includes(b.id)).map((b) => (
                              <option key={b.id} value={b.id}>{b.batchNo}</option>
                            ))}
                          </select>
                          <p className="mt-1 text-[15px] whitespace-nowrap text-muted">Expires {formatExpiry(batch.expiry)}</p>
                        </td>
                        <td>
                          <input
                            aria-label={`Quantity of ${medicine.brand}`}
                            aria-invalid={problem ? true : undefined}
                            inputMode="numeric"
                            value={line.qty}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setLine(index, { qty: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter") return;
                              e.preventDefault();
                              searchBox.current?.focus();
                            }}
                            className={`min-h-11 w-24 rounded-[7px] border bg-white px-2.5 ${problem ? "border-2 border-danger" : "border-edge"}`}
                          />
                          <p className={`mt-1 text-[15px] whitespace-nowrap ${problem ? "font-semibold text-danger" : "text-muted"}`}>
                            {problem || `of ${batch.quantity}`}
                          </p>
                        </td>
                        <td className="num font-semibold">{formatMoney(sums.items[index].gross)}</td>
                        <td>
                          <button
                            type="button"
                            aria-label={`Remove ${medicine.brand}`}
                            onClick={() => change({ lines: bill.lines.filter((l) => l !== line) })}
                            className="flex size-11 cursor-pointer items-center justify-center rounded-[7px] text-danger hover:bg-danger-bg"
                          >
                            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            !saved && <p className="mt-5 text-lg">Search for a medicine above to start this bill.</p>
          )}
          <p className="mt-4 text-[15px] text-muted">The batch that expires first is chosen for you. Expired batches cannot be billed.</p>
          <p className="mt-1 hidden text-[15px] text-muted lg:block">Keys: F2 search, Enter adds the first result, F4 changes the payment, F9 saves.</p>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex w-full flex-col gap-3.5 rounded-xl bg-mist p-6 xl:w-[330px] xl:shrink-0"
        >
          <Field label="Customer name" autoComplete="off" placeholder="Walk-in customer" value={bill.customerName} onChange={(e) => change({ customerName: e.target.value })} />
          <Field
            label="Phone"
            type="tel"
            autoComplete="off"
            hint={bill.method === "DUE" ? undefined : "Needed only to pay later"}
            value={bill.customerPhone}
            onChange={(e) => change({ customerPhone: e.target.value })}
          />
          {needsDoctor && (
            <Field label="Doctor’s name" autoComplete="off" hint="This bill has a prescription medicine" value={bill.doctorName} onChange={(e) => change({ doctorName: e.target.value })} />
          )}
          <fieldset>
            <legend className="mb-1.5 font-semibold">Payment</legend>
            <div className="grid grid-cols-2 gap-2">
              {PAY_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={bill.method === key}
                  onClick={() => change({ method: key })}
                  className={`min-h-12 cursor-pointer rounded-[7px] border-[1.5px] border-leaf font-semibold ${bill.method === key ? "bg-leaf text-white" : "bg-white text-leaf"}`}
                >
                  {PAY_METHODS[key]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Discount (%)" inputMode="decimal" value={bill.discount} onChange={(e) => change({ discount: e.target.value })} />
            {bill.method === "CASH" && <Field label="Cash given" inputMode="decimal" value={bill.cashGiven} onChange={(e) => change({ cashGiven: e.target.value })} />}
          </div>
          <dl>
            <Row name="Medicines at MRP" value={formatMoney(sums.gross)} />
            {sums.discount > 0 && <Row name="Discount" value={formatMoney(-sums.discount)} />}
            <Row name="GST included" value={formatMoney(sums.gst)} />
            {sums.roundOff !== 0 && <Row name="Round off" value={formatMoney(sums.roundOff)} />}
            <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-[#b4cbbe] pt-2.5 font-bold">
              <dt className="text-xl">To pay</dt>
              <dd className="text-[32px] leading-tight">{formatMoney(sums.total)}</dd>
            </div>
            {bill.method === "CASH" && sums.total > 0 && given >= sums.total && (
              <div className="flex justify-between pt-1 font-semibold">
                <dt>Return to customer</dt>
                <dd>{formatMoney(given - sums.total)}</dd>
              </div>
            )}
          </dl>
          {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
          <Button type="submit" disabled={pending} className="min-h-14 text-lg">
            {pending ? "Saving" : "Save bill"}
          </Button>
        </form>
      </div>
    </>
  );
}

const Row = ({ name, value }: { name: string; value: string }) => (
  <div className="flex justify-between py-0.5">
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
);

function StockChip({ count }: { count: number }) {
  if (!count) return <Chip look="danger">Out of stock</Chip>;
  return <Chip look={count <= 10 ? "warn" : "ok"}>{count} in stock</Chip>;
}
