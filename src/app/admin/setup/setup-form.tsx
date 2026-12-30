"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import { createShop } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState(createShop, idle);
  const kept = (name: string) => ({ name, defaultValue: state.values?.[name], error: state.fieldErrors?.[name] });
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <Field label="Setup code" name="code" type="password" autoComplete="off" hint="The SETUP_CODE from your hosting settings" error={state.fieldErrors?.code} />
      <Field label="Shop name" {...kept("shopName")} />
      <Field label="Owner name" {...kept("name")} autoComplete="name" />
      <Field label="Owner email" {...kept("email")} type="email" autoComplete="username" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters. You sign in with this." error={state.fieldErrors?.password} />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="min-h-13 text-lg">
        {pending ? "Creating" : "Create shop"}
      </Button>
    </form>
  );
}
