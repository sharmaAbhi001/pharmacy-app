"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import { createStaff } from "./actions";

export function AddStaffForm() {
  const [state, action, pending] = useActionState(createStaff, idle);
  const errors = state.fieldErrors;
  return (
    <form action={action} noValidate autoComplete="off" className="flex flex-col gap-4">
      <Field label="Name" name="name" defaultValue={state.values?.name} error={errors?.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        defaultValue={state.values?.email}
        error={errors?.email}
      />
      <Field
        label="First password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters. They can change it in Settings."
        error={errors?.password}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        Add staff
      </Button>
    </form>
  );
}
