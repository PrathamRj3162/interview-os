"use client";

import { useId } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { NAV, NAV_GROUPS, type NavItem } from "@/lib/nav";
import { Sprite } from "@/components/pixel/sprite";
import { cn } from "@/lib/utils";

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const id = useId();
  const live = NAV.filter((n) => n.available);
  const soon = NAV.filter((n) => !n.available);
  return (
    <div className="space-y-3">
      <NavList items={live.filter((n) => !n.group)} pathname={pathname} onNavigate={onNavigate} />
      {NAV_GROUPS.map((g) => (
        <section key={g} aria-labelledby={`${id}-${g}`}>
          <p id={`${id}-${g}`} className="mb-1 px-3 font-mono text-[11px] font-medium uppercase tracking-widest text-muted">{g}</p>
          <NavList items={live.filter((n) => n.group === g)} pathname={pathname} onNavigate={onNavigate} />
        </section>
      ))}
      {soon.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-muted hover:text-text">
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
            Coming soon <span className="ml-auto rounded bg-surface-3 px-1.5 font-mono normal-case">{soon.length}</span>
          </summary>
          <ul className="mt-1 space-y-0.5" aria-label="Modules not available yet">
            {soon.map(({ href, label, icon: Icon }) => (
              <li key={href} className="flex items-center gap-3 px-3 py-1.5 text-sm text-muted/70">
                <Icon className="size-4 shrink-0" aria-hidden />{label}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** The current page gets a game-menu cursor. */
function NavList({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + "/");
        return (
          <li key={href}>
            <Link
              href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("relative flex items-center gap-3 rounded-[var(--radius-md)] py-2 pl-5 pr-3 text-sm lg:py-1 transition-colors duration-[var(--duration-fast)]",
                active ? "bg-accent-soft font-medium text-text" : "text-muted hover:bg-surface-2 hover:text-text")}
            >
              {active && <Sprite name="cursor" size={10} className="absolute left-1.5 text-primary" />}
              <Icon className={cn("size-4 shrink-0", active && "text-accent")} aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
