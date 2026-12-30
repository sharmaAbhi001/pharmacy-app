import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-[7px] px-5 text-center font-semibold no-underline disabled:cursor-not-allowed disabled:opacity-60";
const looks = {
  primary: "bg-leaf text-white hover:bg-leaf-dark",
  secondary: "border-[1.5px] border-leaf bg-white text-leaf hover:bg-mist",
};
type Look = { look?: keyof typeof looks };

export function Button({ look = "primary", className = "", ...props }: ComponentProps<"button"> & Look) {
  return <button {...props} className={`${base} ${looks[look]} ${className}`} />;
}

export function LinkButton({ look = "primary", className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link {...props} className={`${base} ${looks[look]} ${className}`} />;
}
