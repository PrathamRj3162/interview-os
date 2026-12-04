"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Emblem, TIER_COLOR } from "@/components/progress/emblem";
import { ProgressBar } from "@/components/ui/card";
import { Sprite } from "@/components/pixel/sprite";
import type { Rank } from "@/lib/progress/xp";

type Player = { rank: Rank; level: number; into: number; span: number; streak: number };
const REFRESH_MS = 30_000;

/** Rank, level, XP and streak in the app shell. Fetched in the browser so it never delays a page or a form save. */
export function PlayerCard() {
  const [p, setP] = useState<Player | null>(null);
  const ref = useRef<HTMLAnchorElement>(null);
  const fetchedAt = useRef(0); // per mount, so signing in as someone else always refetches
  const pathname = usePathname();
  useEffect(() => {
    if (ref.current && ref.current.offsetParent === null) return; // hidden on this screen size
    if (Date.now() - fetchedAt.current < REFRESH_MS) return;
    let alive = true;
    fetch("/api/player").then((r) => (r.ok ? r.json() : null)).then((d: Player | null) => { if (alive && d) { fetchedAt.current = Date.now(); setP(d); } }).catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  return (
    <Link ref={ref} href="/progress" aria-label={p ? `${p.rank.label}, level ${p.level}, ${p.streak} day streak. Open progress` : "Open progress"}
      className="block min-h-[84px] rounded-[var(--radius-lg)] border border-border bg-surface-2 p-3 transition-colors hover:border-accent/60">
      {p && (
        <>
          <span className="flex items-center gap-3">
            <Emblem rank={p.rank} size={38} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium" style={{ color: TIER_COLOR[p.rank.tier.id] }}>{p.rank.label}</span>
              <span className="flex items-center justify-between text-xs text-muted">
                <span>Level {p.level}</span>
                <span className="inline-flex items-center gap-1 tabular-nums"><Sprite name="flame" size={12} className={p.streak ? "text-warning" : "text-muted"} />{p.streak}</span>
              </span>
            </span>
          </span>
          <span className="mt-2.5 block"><ProgressBar value={p.into} max={p.span} label="XP to next level" tone="primary" /></span>
        </>
      )}
    </Link>
  );
}
