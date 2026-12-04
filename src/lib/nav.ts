import {
  LayoutDashboard, FileText, Code2, BookOpen, Network, FolderGit2, Mic, CalendarCheck,
  Trophy, Layers, Settings, Building2, Timer, BookMarked, Repeat, Bot, type LucideIcon,
} from "lucide-react";

/**
 * `available: false` modules render as non-interactive items labelled with their build phase,
 * so the UI never offers a button that does nothing.
 */
export type NavGroup = "Train" | "Rounds" | "Loadout" | "Player";
export const NAV_GROUPS: NavGroup[] = ["Train", "Rounds", "Loadout", "Player"];
export type NavItem = { href: string; label: string; icon: LucideIcon; available: boolean; phase?: number; group?: NavGroup };

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, available: true },
  { href: "/resume", label: "Resume intelligence", icon: FileText, available: true, group: "Loadout" },
  { href: "/dsa", label: "DSA academy", icon: Code2, available: true, group: "Train" },
  { href: "/fundamentals", label: "CS fundamentals", icon: BookOpen, available: true, group: "Train" },
  { href: "/system-design", label: "System design lab", icon: Network, available: true, group: "Train" },
  { href: "/projects", label: "Project deep-dive", icon: FolderGit2, available: true, group: "Loadout" },
  { href: "/oa", label: "Online assessments", icon: Timer, available: true, group: "Rounds" },
  { href: "/ai-round", label: "AI-assisted round", icon: Bot, available: true, group: "Rounds" },
  { href: "/interview", label: "Mock interviews", icon: Mic, available: true, group: "Rounds" },
  { href: "/stories", label: "Story bank", icon: BookMarked, available: true, group: "Loadout" },
  { href: "/loops", label: "Loop simulator", icon: Repeat, available: true, group: "Rounds" },
  { href: "/companies", label: "Company styles", icon: Building2, available: true, group: "Loadout" },
  { href: "/planner", label: "Study planner", icon: CalendarCheck, available: true, group: "Player" },
  { href: "/progress", label: "Progress & XP", icon: Trophy, available: true, group: "Player" },
  { href: "/revision", label: "Revision", icon: Layers, available: true, group: "Train" },
  { href: "/settings", label: "Settings", icon: Settings, available: true, group: "Player" },
];
