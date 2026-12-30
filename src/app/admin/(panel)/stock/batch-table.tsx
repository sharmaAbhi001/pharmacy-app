"use client";

import { Fragment, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { Select } from "@/components/ui/select";
import { formatExpiry } from "@/lib/dates";
import { idle } from "@/lib/form-state";
import { formatMoney } from "@/lib/money";
import { ADJUST_REASONS, plural } from "@/lib/options";
import type { BatchRow } from "@/server/stock/service";
import { changeStock } from "./actions";

const STATUS = {
  expired: { look: "danger", text: "Expired, not for sale" },
  soon: { look: "warn", text: "Expires soon" },
  ok: { look: "ok", text: "Good" },
} as const;

export function BatchTable({ rows, canAdjust }: { rows: BatchRow[]; canAdjust: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="table-box">
      <table className="table min-w-[760px]">
        <thead>
          <tr>
            <th scope="col">Medicine and batch</th>
            <th scope="col">Expiry</th>
            <th scope="col">Rack</th>
            <th scope="col" className="num">Quantity</th>
            <th scope="col" className="num">MRP per pack</th>
            <th scope="col">Status</th>
            {canAdjust && <th scope="col"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <Fragment key={b.id}>
              <tr>
                <th scope="row" className="font-normal">
                  <p className="font-semibold leading-snug">{b.brand}</p>
                  <p className="text-[15px] text-muted">{b.batchNo}</p>
                </th>
                <td className="whitespace-nowrap">{formatExpiry(b.expiry)}</td>
                <td>{b.rack}</td>
                <td className="num font-semibold">{b.quantity}</td>
                <td className="num">{formatMoney(b.mrp)}</td>
                <td><Chip look={STATUS[b.status].look}>{STATUS[b.status].text}</Chip></td>
                {canAdjust && (
                  <td className="num">
                    <Button
                      type="button"
                      look="secondary"
                      aria-expanded={openId === b.id}
                      aria-label={`Adjust ${b.brand}, batch ${b.batchNo}`}
                      onClick={() => setOpenId(openId === b.id ? null : b.id)}
                    >
                      Adjust
                    </Button>
                  </td>
                )}
              </tr>
              {openId === b.id && (
                <tr>
                  <td colSpan={7}>
                    <AdjustForm key={b.quantity} batch={b} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdjustForm({ batch }: { batch: BatchRow }) {
  const [state, action, pending] = useActionState(changeStock, idle);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState(batch.status === "expired" ? "EXPIRED" : "COUNT");
  const change = /^\d+$/.test(quantity) ? Number(quantity) - batch.quantity : null;
  return (
    <form action={action} noValidate className="grid max-w-3xl gap-4 rounded-xl bg-mist p-5 sm:grid-cols-3">
      <input type="hidden" name="batchId" value={batch.id} />
      <input type="hidden" name="seen" value={batch.quantity} />
      <Select label="Reason" name="reason" value={reason} onChange={(e) => setReason(e.target.value)} options={ADJUST_REASONS} error={state.fieldErrors?.reason} />
      <Field
        label="Correct quantity now"
        name="quantity"
        inputMode="numeric"
        value={quantity}
        onChange={(e) => setQuantity(e.target.value)}
        error={state.fieldErrors?.quantity}
        hint={change === null ? `${plural(batch.quantity, batch.unit)} in stock` : change === 0 ? "No change" : change < 0 ? `Removes ${-change}` : `Adds ${change}`}
      />
      <Field label="Note" name="note" placeholder="Optional" maxLength={200} />
      <div className="flex flex-col items-start gap-3 sm:col-span-3">
        <FormMessage state={state} />
        <Button type="submit" disabled={pending}>
          Save adjustment
        </Button>
      </div>
    </form>
  );
}
