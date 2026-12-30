import { IMPORT_FIELDS, type ImportRow } from "@/lib/import-columns";
import { UserError } from "@/server/errors";

// Types are not checked when a browser calls the server, so the shape is made sure of here.
export function cleanRows(rows: unknown): ImportRow[] {
  if (!Array.isArray(rows)) throw new UserError("This file could not be read.");
  return rows.map((row) => {
    const clean = {} as ImportRow;
    for (const field of IMPORT_FIELDS) {
      const value = (row as Record<string, unknown> | null)?.[field];
      clean[field] = typeof value === "string" ? value.trim().slice(0, 200) : "";
    }
    return clean;
  });
}
