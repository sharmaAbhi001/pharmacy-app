"use client";

// Shows the new results as soon as a filter changes, with no button to press.
export function AutoSubmit({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className} onChange={(e) => (e.target as HTMLInputElement).form?.requestSubmit()}>
      {children}
    </div>
  );
}
