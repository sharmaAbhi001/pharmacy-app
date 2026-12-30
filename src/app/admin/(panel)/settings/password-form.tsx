"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import { changePassword } from "./actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, idle);
  const errors = state.fieldErrors;
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={errors?.currentPassword}
        className="sm:col-span-2"
      />
      <Field
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={errors?.newPassword}
      />
      <Field
        label="Repeat new password"
        name="repeatPassword"
        type="password"
        autoComplete="new-password"
        error={errors?.repeatPassword}
      />
      <div className="flex flex-col items-start gap-4 sm:col-span-2">
        <FormMessage state={state} />
        <Button type="submit" disabled={pending}>
          Change password
        </Button>
      </div>
    </form>
  );
}
