import { useId, type ComponentProps } from "react";

export function Field({
  label,
  hint,
  error,
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-base font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className={`min-h-12 w-full rounded-[7px] border bg-white px-3.5 py-2 font-medium ${
          error ? "border-2 border-danger" : "border-edge"
        }`}
      />
      {note && (
        <p id={`${id}-note`} className={`text-[15px] ${error ? "font-semibold text-danger" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
