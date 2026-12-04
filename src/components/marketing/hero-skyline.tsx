/**
 * Original generated 16-bit night skyline: stars, a cratered pixel moon, two rows of stepped buildings with lit
 * windows and a tiled street. Deterministic, pure SVG on an 8px grid: ~0 KB of images, no layout shift.
 */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
const G = 8;
const snap = (n: number) => Math.round(n / G) * G;
const W = 1440, H = 520;
const CRATERS = [[1080, 120, 32, 24], [1136, 160, 24, 16], [1088, 184, 16, 16], [1144, 112, 16, 8]];

export function HeroSkyline() {
  const r = rng(42);
  const stars = Array.from({ length: 30 }, () => ({ x: snap(780 + r() * 660), y: snap(r() * 300), s: r() > 0.8 ? 4 : 2, t: r() > 0.8 }));
  const moon = Array.from({ length: 18 }, (_, i) => {
    const half = snap(Math.sqrt(Math.max(0, 72 ** 2 - ((i - 8.5) * G) ** 2)));
    return { y: 88 + i * G, half };
  });
  const row = (min: number, span: number, wMin: number, wSpan: number) => {
    const out: { x: number; w: number; h: number; step: number }[] = [];
    for (let x = -16; x < W; ) { const w = snap(wMin + r() * wSpan), h = snap(min + r() * span); out.push({ x, w, h, step: r() > 0.5 ? snap(w / 4) : 0 }); x += w; }
    return out;
  };
  const far = row(130, 130, 48, 80), near = row(50, 120, 72, 96);
  const windows = near.flatMap((b) => {
    const out: { x: number; y: number; c: string }[] = [];
    for (let y = H - b.h + 16; y < H - 12; y += 16) for (let x = b.x + 8; x < b.x + b.w - 8; x += 16) {
      const v = r(); if (v > 0.8) out.push({ x, y, c: v > 0.95 ? "var(--glow-cyan)" : v > 0.92 ? "var(--glow-pink)" : "var(--primary)" });
    }
    return out;
  });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#0b0a12_0_40%,#120e20_40%_58%,#1a1230_58%_74%,#251741_74%)]" />
      <svg className="absolute inset-x-0 bottom-10 h-[min(520px,85%)] w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges">
        {stars.map((s, i) => <rect key={i} x={s.x} y={s.y} width={s.s} height={s.s} fill="#eceaf4" opacity="0.6" className={s.t ? "twinkle" : undefined} style={s.t ? { animationDelay: `${(i % 7) * 0.4}s` } : undefined} />)}
        {moon.map((m, i) => <rect key={i} x={1120 - m.half} y={m.y} width={m.half * 2} height={G} fill="#e9dfb8" />)}
        {CRATERS.map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill="#c9bd92" />)}
        <g fill="#1c1533">{far.map((b, i) => <g key={i}><rect x={b.x} y={H - b.h} width={b.w} height={b.h} />{b.step > 0 && <rect x={b.x + b.step} y={H - b.h - 16} width={b.w - b.step * 2} height="16" />}</g>)}</g>
        <g fill="#0e0b18">{near.map((b, i) => <g key={i}><rect x={b.x} y={H - b.h} width={b.w} height={b.h} />{b.step > 0 && <rect x={b.x + b.step} y={H - b.h - 8} width={b.w - b.step * 2} height="8" />}</g>)}</g>
        {windows.map((w, i) => <rect key={i} x={w.x} y={w.y} width="6" height="8" fill={w.c} opacity="0.6" />)}
      </svg>
      {/* tiled street */}
      <div className="absolute inset-x-0 bottom-0 h-10 border-t-4 border-accent/50 bg-[#0e0b18] bg-[linear-gradient(to_right,rgb(167_139_250/0.14)_0_50%,transparent_50%)] bg-[length:32px_100%]" />
    </div>
  );
}
