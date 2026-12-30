"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { endSession, startSession } from "@/server/auth/current-user";
import { connectDb } from "@/server/db/connect";
import { UserError } from "@/server/errors";
import { fieldErrors } from "@/server/field-errors";
import { loginSchema } from "@/server/users/schemas";
import { checkLogin } from "@/server/users/service";

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: String(form.get("email") ?? "") };
  const input = loginSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };

  // The hosting server fills this in. It is only used to slow down password guessing.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  try {
    await connectDb();
    await startSession(await checkLogin(input.data.email, input.data.password, ip));
  } catch (error) {
    if (error instanceof UserError) return { status: "error", message: error.message, values };
    console.error("Sign in failed", error);
    return { status: "error", message: "Could not reach the database. Try again in a minute.", values };
  }
  redirect("/admin");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}
