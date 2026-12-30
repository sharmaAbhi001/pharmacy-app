import "server-only";
import { notFound } from "next/navigation";
import { UserError } from "./errors";

// For pages opened by id: "was not found" becomes the 404 page.
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof UserError) notFound();
    throw error;
  }
}
