import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { connectDb } from "@/server/db/connect";
import { hasSetupCode, isSetUp } from "@/server/users/first-setup";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Set up your shop" };

export default function SetupPage() {
  return (
    <main className="mx-auto w-full max-w-[460px] p-6 py-12">
      <h1 className="mb-2 text-[38px] leading-tight font-bold">Set up your shop</h1>
      <Suspense fallback={<p role="status">Loading</p>}>
        <Setup />
      </Suspense>
    </main>
  );
}

async function Setup() {
  await connection();
  await connectDb();
  if (await isSetUp()) redirect("/admin/login");
  if (!hasSetupCode()) {
    return (
      <p className="text-lg">
        Add SETUP_CODE in the settings of your hosting, with 8 or more characters, and deploy again. Then open this page.
      </p>
    );
  }
  return (
    <>
      <p className="mb-6 text-muted">This creates the owner’s login. It works only once.</p>
      <SetupForm />
    </>
  );
}
