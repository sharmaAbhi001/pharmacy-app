import type { ComponentProps } from "react";

export function Check({
  label,
  hint,
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-start gap-3 py-2 ${className}`}>
      <input
        key={String(props.defaultChecked)}
        {...props}
        type="checkbox"
        className="mt-0.5 size-[22px] shrink-0 cursor-pointer accent-leaf"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-[15px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}
