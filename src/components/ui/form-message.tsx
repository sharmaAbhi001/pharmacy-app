import type { FormState } from "@/lib/form-state";

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-[7px] px-3.5 py-2.5 font-semibold ${
        isError ? "bg-danger-bg text-danger" : "bg-ok-bg text-leaf"
      }`}
    >
      {state.message}
    </p>
  );
}
