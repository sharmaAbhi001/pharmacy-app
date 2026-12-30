"use client";

import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Print bill" }: { label?: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="mb-6 print:hidden">
      {label}
    </Button>
  );
}
