import { cn } from "@/lib/utils";
import { DIVISIONS, type Rank } from "@/lib/progress/xp";

/** Tier colours: a calm-to-neon progression. */
export const TIER_COLOR: Record<string, string> = {
  intern: "#94a3b8", junior: "#34d399", sde1: "#60a5fa", sde2: "#a78bfa", senior: "#fb923c", staff: "#f472b6", principal: "#ffd43b",
};

const CODE: Record<string, string> = { intern: "IN", junior: "JR", sde1: "S1", sde2: "S2", senior: "SR", staff: "ST", principal: "PR" };

/** Pixel shield on a 16×18 grid: [first column, width] for each row. */
const SHIELD: [number, number][] = [
  [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14], [1, 14], [2, 12], [3, 10], [4, 8], [5, 6], [7, 2],
];

/** Original pixel emblem: tier colour, two-letter tier code, and 1–3 pips for the division (III → I). */
export function Emblem({ rank, size = 72, className }: { rank: Rank; size?: number; className?: string }) {
  const c = TIER_COLOR[rank.tier.id] ?? "#a78bfa";
  const pips = DIVISIONS.indexOf(rank.division) + 1;
  const initials = CODE[rank.tier.id] ?? rank.tier.name.slice(0, 2).toUpperCase();
  return (
    <svg width={size} height={size} viewBox="-1 0 18 18" className={cn("shrink-0", className)} role="img" aria-label={`${rank.label} emblem`}>
      <g shapeRendering="crispEdges">
        {SHIELD.map(([x, w], y) => <rect key={y} x={x} y={y} width={w} height="1" fill={c} />)}
        {SHIELD.slice(1, -2).map(([x, w], i) => <rect key={i} x={x + 1} y={i + 1} width={Math.max(0, w - 2)} height="1" fill="var(--surface-2)" />)}
        {SHIELD.slice(1, -2).map(([x, w], i) => <rect key={i} x={x + 1} y={i + 1} width={Math.max(0, w / 2 - 1)} height="1" fill={c} opacity="0.2" />)}
        {Array.from({ length: pips }, (_, i) => <rect key={i} x={7.25 + (i - (pips - 1) / 2) * 2.5} y="11.8" width="1.5" height="1.5" fill={c} />)}
      </g>
      <text x="8" y="9.4" textAnchor="middle" fontSize="8.5" fill={c} fontFamily="var(--font-pixel), monospace">{initials}</text>
    </svg>
  );
}
