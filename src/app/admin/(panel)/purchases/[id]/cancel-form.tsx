"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import { cancel } from "../actions";

export function CancelForm({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState(cancel, idle);
  return (
    <section className="mt-8 border-t border-line pt-6">
      {!asking ? (
        <Button type="button" look="secondary" onClick={() => setAsking(true)}>
          Cancel this purchase
        </Button>
      ) : (
        <form action={action} className="flex flex-col items-start gap-3">
          <input type="hidden" name="id" value={id} />
          <p className="max-w-[60ch]">
            <strong>Cancel this purchase?</strong> Its stock is taken out and the amount is removed from the supplier’s due. You can then enter the bill again.
          </p>
          <FormMessage state={state} />
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={pending}>
              Yes, cancel it
            </Button>
            <Button type="button" look="secondary" onClick={() => setAsking(false)}>
              Keep it
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
