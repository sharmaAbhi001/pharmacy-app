"use client";

import { Button } from "@/components/ui/button";

export default function AdminError({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-xl p-6 py-16">
      <h1 className="text-3xl font-bold">This page could not load</h1>
      <p className="mt-3 mb-6 text-lg">
        The database may be unreachable. Check your internet connection, then try again.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
