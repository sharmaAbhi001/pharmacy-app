import { useEffect, useState } from "react";
import type { SellableMedicine } from "@/server/billing/service";

type Result = { q: string; rows: SellableMedicine[]; failed?: boolean };

export async function findMedicines(q: string, signal?: AbortSignal): Promise<SellableMedicine[]> {
  const response = await fetch(`/admin/billing-search?q=${encodeURIComponent(q)}`, { signal });
  // Signed out: the server sends the login page instead of results. Loading again shows it.
  if (response.status === 401 || response.redirected) window.location.reload();
  if (!response.ok) throw new Error("Search failed");
  return response.json();
}

// Waits for a short pause in typing, and drops an answer that arrives late.
export function useSearch(text: string): Result | null {
  const q = text.trim();
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    if (!q) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const rows = await findMedicines(q, stop.signal);
        if (!stop.signal.aborted) setResult({ q, rows });
      } catch {
        if (!stop.signal.aborted) setResult({ q, rows: [], failed: true });
      }
    }, 150);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [q]);
  return q ? result : null;
}
