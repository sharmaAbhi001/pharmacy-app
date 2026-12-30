import Link from "next/link";

export function Pager({
  page,
  pages,
  path,
  query = {},
  words = { older: "Next", newer: "Previous", of: (a: number, b: number) => `Page ${a} of ${b}` },
}: {
  page: number;
  pages: number;
  path: string;
  query?: Record<string, string | undefined>;
  words?: { older: string; newer: string; of: (page: number, pages: number) => string };
}) {
  if (pages <= 1) return null;
  const link = (to: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
    params.set("page", String(to));
    return `${path}?${params}`;
  };
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center gap-5">
      {page > 1 && (
        <Link href={link(page - 1)} className="py-2 font-semibold text-leaf underline">
          {words.newer}
        </Link>
      )}
      <span className="text-muted">{words.of(page, pages)}</span>
      {page < pages && (
        <Link href={link(page + 1)} className="py-2 font-semibold text-leaf underline">
          {words.older}
        </Link>
      )}
    </nav>
  );
}

export const pageNumber = (value: unknown) => Math.min(10_000, Math.max(1, Math.trunc(Number(value)) || 1));
