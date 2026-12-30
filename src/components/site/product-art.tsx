import type { CATEGORIES } from "@/lib/options";

type Category = (typeof CATEGORIES)[number];

// Simple drawings, one for each type of medicine, in the shop's own colours.
// Shops rarely have a photo of every medicine, and a drawing is never the wrong pack.
const main = "var(--color-leaf)";
const dark = "var(--color-leaf-dark)";
const soft = "var(--color-line)";
const accent = "var(--color-accent)";
const white = "#ffffff";

function Strip({ rx }: { rx?: boolean }) {
  return (
    <g transform="rotate(-8 60 60)">
      <rect x="30" y="14" width="60" height="92" rx="8" fill={soft} />
      <path d="M30 37h60M30 60h60M30 83h60" stroke={white} strokeWidth="1.5" strokeDasharray="3 4" />
      {rx && <rect x="35" y="14" width="5" height="92" fill="#c4232b" />}
      {[26, 49, 72, 95].flatMap((y) => [52, 75].map((x) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y - 1} rx="9" ry="7.5" fill={white} />
          <path d={`M${x - 5} ${y - 1}h10`} stroke={soft} strokeWidth="1.5" />
        </g>
      )))}
    </g>
  );
}

const Capsule = ({ x, y, turn, color }: { x: number; y: number; turn: number; color: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d="M-26 0a11 11 0 0 1 11-11H0v22h-15a11 11 0 0 1-11-11z" fill={color} />
    <path d="M26 0a11 11 0 0 0-11-11H0v22h15A11 11 0 0 0 26 0z" fill={white} />
    <path d="M-16-6h12M4-6h12" stroke={white} strokeOpacity=".5" strokeWidth="2.5" strokeLinecap="round" />
  </g>
);

const Bottle = () => (
  <g>
    <rect x="46" y="12" width="28" height="16" rx="4" fill={accent} />
    <path d="M50 28h20v7c0 4 14 6 14 18v45a10 10 0 0 1-10 10H46a10 10 0 0 1-10-10V53c0-12 14-14 14-18z" fill={main} />
    <rect x="36" y="60" width="48" height="32" fill={white} />
    <path d="M57 67h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill={main} />
    <path d="M42 52c1-6 6-8 9-10" stroke={white} strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" fill="none" />
  </g>
);

const art: Record<Category, (rx?: boolean) => React.ReactNode> = {
  Tablets: (rx) => <Strip rx={rx} />,
  Capsules: () => (<><Capsule x={52} y={40} turn={-28} color={main} /><Capsule x={70} y={64} turn={14} color={accent} /><Capsule x={48} y={86} turn={-8} color={main} /></>),
  Syrups: () => <Bottle />,
  Injections: () => (
    <>
      <rect x="28" y="44" width="30" height="60" rx="6" fill={soft} /><rect x="28" y="62" width="30" height="26" fill={white} /><path d="M34 70h18M34 78h12" stroke={main} strokeWidth="3" />
      <rect x="33" y="30" width="20" height="15" rx="3" fill={accent} />
      <g transform="rotate(20 82 60)"><rect x="74" y="34" width="16" height="48" rx="3" fill={white} stroke={main} strokeWidth="3" /><path d="M76 58h12v22H76z" fill={main} fillOpacity=".35" /><path d="M82 34V20M74 20h16M82 82v20" stroke={main} strokeWidth="3" strokeLinecap="round" /></g>
    </>
  ),
  Drops: () => (
    <>
      <path d="M54 12h12l4 22H50z" fill={accent} /><rect x="46" y="34" width="28" height="10" rx="3" fill={dark} />
      <rect x="40" y="44" width="40" height="62" rx="9" fill={main} /><rect x="40" y="62" width="40" height="28" fill={white} />
      <path d="M60 67c5 7 7 9 7 12a7 7 0 0 1-14 0c0-3 2-5 7-12z" fill={main} />
    </>
  ),
  "Skin care": () => (
    <g transform="rotate(12 60 60)">
      <path d="M38 14h44l-7 72H45z" fill={main} /><path d="M41 44h38l-2.6 26H43.600z" fill={white} /><rect x="48" y="86" width="24" height="18" rx="4" fill={accent} /><path d="M50 54h20M50 61h12" stroke={main} strokeWidth="3" />
    </g>
  ),
  Powders: () => (
    <>
      <path d="M32 20h56v84H32z" fill={main} /><path d="M32 20h56v9H32zM32 95h56v9H32z" fill={dark} /><circle cx="60" cy="62" r="19" fill={white} /><path d="M60 50c6 8 9 11 9 15a9 9 0 0 1-18 0c0-4 3-7 9-15z" fill={accent} />
    </>
  ),
  Inhalers: () => (
    <>
      <rect x="44" y="12" width="26" height="40" rx="5" fill={soft} /><path d="M38 40h38v40l22 6v18H52a14 14 0 0 1-14-14z" fill={main} /><rect x="92" y="83" width="9" height="24" rx="3" fill={accent} /><path d="M46 50v32" stroke={white} strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  "Medical items": () => (
    <>
      <path d="M46 34v-8a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v8" stroke={dark} strokeWidth="6" fill="none" /><rect x="20" y="34" width="80" height="62" rx="10" fill={main} /><circle cx="60" cy="65" r="20" fill={white} /><path d="M56 53h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill={accent} />
    </>
  ),
  Other: () => (
    <>
      <path d="M28 36l32-12 32 12v52l-32 12-32-12z" fill={main} /><path d="M28 36l32 12 32-12-32-12z" fill={soft} /><path d="M60 48v52" stroke={dark} strokeWidth="2" /><path d="M44 42l32-12" stroke={accent} strokeWidth="7" />
    </>
  ),
};

export function ProductArt({ category, needsPrescription, className = "" }: { category: string; needsPrescription?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={className}>
      {(art[category as Category] ?? art.Other)(needsPrescription)}
    </svg>
  );
}

// The banner picture of a shop that has not added its own.
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 380" aria-hidden="true" className={className}>
      <circle cx="270" cy="200" r="168" fill={white} fillOpacity=".09" />
      <circle cx="270" cy="200" r="118" fill={white} fillOpacity=".08" />
      <path d="M40 336h450" stroke={white} strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(196 58)">
        <rect x="38" y="0" width="84" height="46" rx="10" fill={accent} />
        <path d="M54 8v30M70 8v30M86 8v30M102 8v30" stroke={dark} strokeOpacity=".22" strokeWidth="4" />
        <path d="M46 46h68v14c0 14 38 18 38 54v136a28 28 0 0 1-28 28H36a28 28 0 0 1-28-28V114c0-36 38-40 38-54z" fill={white} />
        <path d="M8 134h144v98H8z" fill={main} />
        <path d="M70 152h20v22h22v20H90v22H70v-22H48v-20h22z" fill={white} />
        <path d="M24 118c2-18 14-26 28-32" stroke={soft} strokeWidth="8" strokeLinecap="round" fill="none" />
      </g>
      <g transform="translate(66 142) rotate(-9 60 100)">
        <rect width="118" height="192" rx="14" fill={soft} />
        <path d="M0 48h118M0 96h118M0 144h118" stroke={white} strokeWidth="3" strokeDasharray="6 7" />
        <rect x="10" width="9" height="192" fill="#c4232b" />
        {[24, 72, 120, 168].flatMap((y) => [46, 90].map((x) => <g key={`${x}${y}`}><ellipse cx={x} cy={y} rx="17" ry="14" fill={white} /><path d={`M${x - 9} ${y}h18`} stroke={soft} strokeWidth="3" /></g>))}
      </g>
      <g transform="translate(368 178)">
        <path d="M0 0h92l-12 118H12z" fill={accent} /><path d="M5 44h82l-4.500 44H9.500z" fill={white} /><path d="M24 60h44M24 72h28" stroke={main} strokeWidth="6" strokeLinecap="round" /><rect x="22" y="118" width="48" height="40" rx="7" fill={white} />
      </g>
      <g transform="translate(406 96) rotate(24)"><path d="M-44 0a19 19 0 0 1 19-19H0v38h-25A19 19 0 0 1-44 0z" fill={accent} /><path d="M44 0a19 19 0 0 0-19-19H0v38h25A19 19 0 0 0 44 0z" fill={white} /></g>
      <circle cx="122" cy="86" r="22" fill={white} /><path d="M108 86h28" stroke={soft} strokeWidth="4" />
    </svg>
  );
}
