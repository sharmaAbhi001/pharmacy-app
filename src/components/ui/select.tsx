import { useId, type ComponentProps } from "react";

export function Select({
  label,
  options,
  error,
  className = "",
  ...props
}: ComponentProps<"select"> & { label: string; options: Record<string, string>; error?: string }) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-base font-semibold">
        {label}
      </label>
      {/* React puts a select back to its first value after a form is sent. The key prevents that. */}
      <select
        key={String(props.defaultValue ?? "")}
        {...props}
        id={id}
        className={`min-h-12 w-full rounded-[7px] border bg-white px-3 py-2 font-medium ${error ? "border-2 border-danger" : "border-edge"}`}
      >
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      {error && <p className="text-[15px] font-semibold text-danger">{error}</p>}
    </div>
  );
}

export const optionsFrom = (list: readonly (string | number)[]) =>
  Object.fromEntries(list.map((item) => [String(item), String(item)]));
