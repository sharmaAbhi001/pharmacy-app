import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-6 py-16">
      <h1 className="text-3xl font-bold">This page was not found</h1>
      <p className="mt-3 mb-4 text-lg">It may have been removed, or the link may be wrong.</p>
      <Link href="/" className="py-2 font-semibold text-leaf underline">
        Go to the home page
      </Link>
    </main>
  );
}
