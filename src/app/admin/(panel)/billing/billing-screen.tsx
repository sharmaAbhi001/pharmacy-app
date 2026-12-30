"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { MedicineName } from "@/components/medicine-name";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { calculateBill, lineAmount } from "@/lib/bill-math";
import { formatExpiry } from "@/lib/dates";
import { formatMoney, parseMoney } from "@/lib/money";
import { PAY_KEYS, PAY_METHODS, plural, type PayMethod } from "@/lib/options";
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
      const match = rows.find((m) => m.exactBarcode) ?? rows.find((m) => !m.sameSalt && !m.isGuess && m.batches.length) ?? null;
      if (match?.batches.length) add(match);
      else {
        const exact = rows.some((m) => !m.sameSalt && !m.isGuess);
        setError(exact ? "This medicine is out of stock." : rows.length ? "No exact match. Pick the right one from the list." : "No medicine matches this search.");
      }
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
            Type or scan a medicine, then tap it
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
          {search && search.rows[0]?.isGuess && <p className="mt-2 font-semibold">No exact match. These names are close, so check before you pick.</p>}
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

          {error && !bill.lines.length && <p role="alert" className="mt-3 font-semibold text-danger">{error}</p>}
          {bill.lines.length > 0 ? (
            <ul className="mt-5 flex flex-col">
              {bill.lines.map((line, index) => {
                const { medicine } = line;
                const batch = batchOf(line);
                const problem = problemOf(line);
                const taken = bill.lines.filter((l) => l !== line).map((l) => l.batchId);
                const batches = medicine.batches.filter((b) => !taken.includes(b.id));
                const qty = wholeQty(line.qty);
                const step = medicine.unitsPerPack;
                const word = step > 1 ? "strip" : medicine.unit;
                return (
                  <li key={line.batchId} className="border-t border-line py-4 last:border-b">
                    <div className="flex items-start justify-between gap-3">
                      <MedicineName
                        brand={medicine.brand}
                        detail={step > 1 ? `${formatMoney(batch.mrp)} for a strip of ${step}, ${formatMoney(lineAmount(batch.mrp, step, 1))} each` : `${formatMoney(batch.mrp)} per ${medicine.unit}`}
                        needsPrescription={medicine.needsPrescription}
                      />
                      <p className="shrink-0 text-xl font-bold">{formatMoney(sums.items[index].gross)}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
                      <div>
                        <label htmlFor={`qty-${line.batchId}`} className="text-[15px] font-semibold">
                          How many {medicine.unit}s
                        </label>
                        <div className="mt-1 flex">
                          <StepButton label={`One ${word} less of ${medicine.brand}`} sign="−" disabled={qty <= step} onClick={() => setLine(index, { qty: String(qty - step) })} className="rounded-l-[7px]" />
                          <input
                            id={`qty-${line.batchId}`}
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
                            className={`min-h-12 w-20 border-y-[1.5px] bg-white px-2 text-center text-lg font-semibold ${problem ? "border-danger" : "border-leaf"}`}
                          />
                          <StepButton label={`One ${word} more of ${medicine.brand}`} sign="+" disabled={qty >= batch.quantity} onClick={() => setLine(index, { qty: String(Math.min(batch.quantity, qty + step)) })} className="rounded-r-[7px]" />
                        </div>
                      </div>
                      <p className={`pb-3 ${problem ? "font-semibold text-danger" : ""}`}>{problem || (step > 1 ? inStrips(qty, step, medicine.unit) : `${batch.quantity} in stock`)}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-5">
                      <div className="flex flex-wrap items-center gap-x-2 text-[15px] text-muted">
                        {batches.length > 1 ? (
                          <select
                            aria-label={`Batch of ${medicine.brand}`}
                            value={line.batchId}
                            onChange={(e) => setLine(index, { batchId: e.target.value })}
                            className="min-h-11 rounded-[7px] border border-edge bg-white px-2 text-ink"
                          >
                            {batches.map((b) => (
                              <option key={b.id} value={b.id}>Batch {b.batchNo}</option>
                            ))}
                          </select>
                        ) : (
                          <span>Batch {batch.batchNo}</span>
                        )}
                        <span>Expires {formatExpiry(batch.expiry)}</span>
                      </div>
                      <button type="button" aria-label={`Remove ${medicine.brand}`} onClick={() => change({ lines: bill.lines.filter((l) => l !== line) })} className="min-h-11 cursor-pointer font-semibold text-danger underline">
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            !saved && !query.trim() && <ol className="mt-6 flex max-w-[60ch] list-decimal flex-col gap-2 pl-6 text-lg">
              <li>Type the first letters of the name above and tap the medicine.</li>
              <li>Set how many tablets or strips.</li>
              <li>Choose how the customer pays and press Save bill.</li>
              <li className="list-none text-base text-muted">Medicine not found? <Link href="/admin/purchases/new" className="font-semibold text-leaf underline">Add stock</Link> first, then sell it here.</li>
            </ol>
          )}
          <p className="mt-4 text-[15px] text-muted">The batch that expires first is chosen for you. Expired batches cannot be billed.</p>
          <p className="mt-1 hidden text-[15px] text-muted lg:block">Keys: F2 search, Enter adds the first result, F4 changes the payment, F9 saves.</p>
        </div>

        {bill.lines.length > 0 && <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex w-full flex-col gap-3.5 rounded-xl bg-mist p-6 xl:w-[330px] xl:shrink-0"
        >
          <Field label={bill.method === "DUE" ? "Customer name" : "Customer name (optional)"} autoComplete="off" value={bill.customerName} onChange={(e) => change({ customerName: e.target.value })} />
          <Field
            label={bill.method === "DUE" ? "Phone" : "Phone (optional)"}
            type="tel"
            autoComplete="off"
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
        </form>}
      </div>
    </>
  );
}

// 35 tablets in strips of 15: "2 strips and 5 tablets"
function inStrips(qty: number, step: number, unit: string) {
  const strips = Math.floor(qty / step);
  const loose = qty % step;
  return [strips && plural(strips, "strip"), loose && plural(loose, unit)].filter(Boolean).join(" and ");
}

const StepButton = ({ label, sign, className, ...props }: { label: string; sign: string; className: string; disabled: boolean; onClick: () => void }) => (
  <button type="button" aria-label={label} {...props} className={`size-12 cursor-pointer border-[1.5px] border-leaf bg-white text-2xl leading-none font-semibold text-leaf hover:bg-mist disabled:cursor-not-allowed disabled:opacity-50 ${className}`}>
    {sign}
  </button>
);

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
