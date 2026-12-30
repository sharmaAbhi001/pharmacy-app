"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { fieldErrors } from "@/server/field-errors";
import { runAction, textValues } from "@/server/run-action";
import { designSchema, saveDesign } from "@/server/shop/design";

export async function changeDesign(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  const input = designSchema.safeParse(values);
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  const image = async (name: "logo" | "hero") => {
    const file = form.get(name);
    if (file instanceof File && file.size) return new Uint8Array(await file.arrayBuffer());
    return form.has(`${name}Removed`) ? null : undefined;
  };
  const images = { logo: await image("logo"), hero: await image("hero") };
  return runAction(async () => {
    await saveDesign(user, input.data, images);
    return "Saved. Your website has the new design now.";
  }, values);
}
