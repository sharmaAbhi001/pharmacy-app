"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import type { StaffRow } from "@/server/users/service";
import { changeStaffAccess, resetPassword } from "./actions";

export function StaffList({ staff }: { staff: StaffRow[] }) {
  if (staff.length === 0) {
    return <p className="border-t border-line py-4">No staff yet. Add the first person with the form.</p>;
  }
  return (
    <ul>
      {staff.map((person) => (
        <StaffItem key={person.id} person={person} />
      ))}
    </ul>
  );
}

function StaffItem({ person }: { person: StaffRow }) {
  const [resetting, setResetting] = useState(false);
  const [access, accessAction, accessPending] = useActionState(changeStaffAccess, idle);
  const [reset, resetAction, resetPending] = useActionState(resetPassword, idle);

  return (
    <li className="flex flex-col gap-3 border-t border-line py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 grow basis-56">
          <p className="text-lg font-semibold leading-snug">{person.name}</p>
          <p className="break-all text-muted">{person.email}</p>
        </div>
        <span
          className={`rounded-[5px] px-2.5 py-0.5 text-[15px] font-semibold ${
            person.isActive ? "bg-ok-bg text-leaf" : "bg-danger-bg text-danger"
          }`}
        >
          {person.isActive ? "Can sign in" : "Blocked"}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            look="secondary"
            aria-expanded={resetting}
            aria-label={`Reset password for ${person.name}`}
            onClick={() => setResetting(!resetting)}
          >
            Reset password
          </Button>
          <form action={accessAction}>
            <input type="hidden" name="staffId" value={person.id} />
            <input type="hidden" name="isActive" value={String(!person.isActive)} />
            <Button
              type="submit"
              look="secondary"
              disabled={accessPending}
              aria-label={`${person.isActive ? "Block" : "Unblock"} ${person.name}`}
            >
              {person.isActive ? "Block" : "Unblock"}
            </Button>
          </form>
        </div>
      </div>
      {resetting && (
        <form action={resetAction} noValidate className="flex flex-wrap items-start gap-3 rounded-xl bg-mist p-4">
          <input type="hidden" name="staffId" value={person.id} />
          <Field
            label={`New password for ${person.name}`}
            name="password"
            type="password"
            autoComplete="new-password"
            hint="This signs them out on all devices."
            error={reset.fieldErrors?.password}
            className="grow basis-60"
          />
          <Button type="submit" disabled={resetPending} className="mt-7">
            Save password
          </Button>
        </form>
      )}
      <FormMessage state={reset} />
      <FormMessage state={access} />
    </li>
  );
}
