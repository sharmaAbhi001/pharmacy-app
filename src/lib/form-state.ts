// What every form action sends back to its form.
export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  // Typed values to put back after an error. Never put a password in here.
  values?: Record<string, string>;
};

export const idle: FormState = { status: "idle" };
