// The red line is printed on real strips of medicines that need a prescription.
export function Strip({ needsPrescription }: { needsPrescription: boolean }) {
  return (
    <svg width="26" height="36" viewBox="0 0 30 42" aria-hidden="true" className="shrink-0">
      <rect width="30" height="42" rx="4" fill="#dce6e1" />
      {needsPrescription && <rect x="3" width="3" height="42" fill="#c4232b" />}
      <g fill="#ffffff" stroke="#a9bdb3">
        {[9, 21, 33].flatMap((y) => [13, 23].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4" />))}
      </g>
    </svg>
  );
}

export function MedicineName({
  brand,
  detail,
  needsPrescription,
  prescriptionText = "Needs a prescription",
  children,
}: {
  brand: string;
  detail: string;
  needsPrescription: boolean;
  prescriptionText?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <Strip needsPrescription={needsPrescription} />
      <div className="min-w-0">
        <p className="font-semibold leading-snug">
          {brand}
          {needsPrescription && <span className="sr-only">. {prescriptionText}</span>}
        </p>
        <p className="text-[15px] leading-snug text-muted">{detail}</p>
        {children}
      </div>
    </div>
  );
}
