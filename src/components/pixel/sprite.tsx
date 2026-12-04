import { cn } from "@/lib/utils";

/**
 * Original 1-bit/2-tone sprites drawn as text. "#" = main colour (currentColor), "+" = shade, "o" = highlight.
 * SVG rects with crisp edges: no image files, any size, follow the text colour.
 */
const SPRITES = {
  cursor: ["#....", "##...", "###..", "####.", "###..", "##...", "#...."],
  flame: ["....#...", "...##...", "..###.#.", ".####.##", ".###o###", "###oo###", "##ooo+##", ".#oo++#.", "..####.."],
  trophy: ["#########", "#.#####.#", "#.##o##.#", ".#####.#.", "..#####..", "...###...", "....#....", "...###...", "..#####.."],
  lock: ["..####..", ".#....#.", ".#....#.", "########", "###++###", "###++###", "########", "########"],
  quest: ["####", "####", "####", "####", ".##.", ".##.", "....", ".##.", ".##."],
  heart: [".##.##.", "#o#####", "#######", ".#####.", "..###..", "...#..."],
  ghost: ["..#####..", ".#######.", "##oo#oo##", "##o+#o+##", "#########", "#########", "#########", "#.##.##.#"],
  star: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", ".###.###.", ".#.....#."],
} as const;
export type SpriteName = keyof typeof SPRITES;

export function Sprite({ name, size = 16, className }: { name: SpriteName; size?: number; className?: string }) {
  const rows = SPRITES[name] as readonly string[];
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} width={(size * w) / Math.max(w, h)} height={(size * h) / Math.max(w, h)} shapeRendering="crispEdges" className={cn("shrink-0", className)}>
      {rows.flatMap((r, y) => [...r].map((c, x) => c === "." ? null : (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === "o" ? "var(--text)" : "currentColor"} opacity={c === "+" ? 0.45 : 1} />
      )))}
    </svg>
  );
}
