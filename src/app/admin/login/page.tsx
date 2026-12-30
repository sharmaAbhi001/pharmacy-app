import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/server/auth/current-user";
import { connectDb } from "@/server/db/connect";
import { isSetUp } from "@/server/users/first-setup";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Shop login" };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <div className="flex flex-col justify-between gap-10 bg-leaf p-7 text-white md:w-[46%] md:p-16">
        <p className="max-w-[13em] text-3xl font-bold leading-tight tracking-tight md:my-auto md:text-[42px]">
          Update your stock, prices and pharmacist details here.
        </p>
        <Link href="/" className="self-start py-2 underline">
          Back to website
        </Link>
      </div>
      <main className="flex grow items-center justify-center p-7 md:p-16">
        <div className="w-full max-w-[400px]">
          <h1 className="mb-6 text-[38px] font-bold leading-tight">Shop login</h1>
          <LoginForm />
          <p className="mt-5 text-muted">Forgot your password? Ask the shop owner to reset it.</p>
        </div>
      </main>
      <Suspense>
        <SkipIfSignedIn />
      </Suspense>
    </div>
  );
}

async function SkipIfSignedIn() {
  if (await getCurrentUser()) redirect("/admin");
  await connection();
  await connectDb();
  if (!(await isSetUp())) redirect("/admin/setup");
  return null;
}
