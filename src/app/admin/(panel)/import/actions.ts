"use server";

import type { ImportRow } from "@/lib/import-columns";
import { requireUser } from "@/server/auth/current-user";
import { UserError } from "@/server/errors";
import { runAction } from "@/server/run-action";
import { checkImport, saveImport, type ImportCheck } from "@/server/stock/import";
import { cleanRows } from "@/server/stock/clean-rows";

export async function checkFile(rows: ImportRow[], inPacks: boolean): Promise<ImportCheck | { error: string }> {
  const user = await requireUser();
  try {
    return await checkImport(user, cleanRows(rows), inPacks === true);
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}

export async function saveFile(rows: ImportRow[], inPacks: boolean) {
  const user = await requireUser();
  return runAction(async () => {
    const changed = await saveImport(user, cleanRows(rows), inPacks === true);
    return `Stock saved. ${changed === 1 ? "1 batch" : `${changed} batches`} changed.`;
  });
}
