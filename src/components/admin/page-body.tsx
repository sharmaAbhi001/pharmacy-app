import { Suspense } from "react";

// Every admin page uses this. The title shows at once, and the part that needs
// the database appears when it is ready.
export function PageBody({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold leading-tight tracking-tight">{title}</h1>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      </div>
      <Suspense
        fallback={
          <p role="status" className="text-lg text-muted">
            Loading
          </p>
        }
      >
        {children}
      </Suspense>
    </>
  );
}

export const OwnerOnly = () => <p className="text-lg">Only the owner can open this page.</p>;
