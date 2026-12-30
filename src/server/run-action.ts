import "server-only";
import { updateTag } from "next/cache";
import type { FormState } from "@/lib/form-state";
import { SITE_TAG } from "@/server/public/service";
import { UserError } from "./errors";

// Runs the work of a server action. Problems the person can fix go back
// to the form, and everything else goes to the error page.
export async function runAction(
  work: () => Promise<string | void>,
  values?: Record<string, string>,
): Promise<FormState> {
  let message: string | void;
  try {
    message = await work();
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    return error.field
      ? { status: "error", fieldErrors: { [error.field]: error.message }, values }
      : { status: "error", message: error.message, values };
  }
  // Shows the change in the admin pages and on the public website.
  updateTag(SITE_TAG);
  return { status: "success", message: message || undefined };
}

export function textValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form) if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  return values;
}
