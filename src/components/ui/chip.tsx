const looks = {
  ok: "bg-ok-bg text-leaf",
  warn: "bg-warn-bg text-warn",
  danger: "bg-danger-bg text-danger",
};

export function Chip({ look, children }: { look: keyof typeof looks; children: React.ReactNode }) {
  return (
    <span className={`inline-block rounded-[5px] px-2.5 py-0.5 text-[15px] font-semibold whitespace-nowrap ${looks[look]}`}>
      {children}
    </span>
  );
}
