import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { WORK_STYLE, workStyleMeta } from "@/lib/oa/workstyle";
import { loadGate } from "@/lib/content/gate";
import { WorkStyleCard } from "@/components/oa/practice-cards";

export const metadata: Metadata = { title: "Work-style practice" };
export const dynamic = "force-dynamic";

const shuffle = <T,>(xs: T[]) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };

/** Original workplace scenarios mapped to Amazon's public Leadership Principles; not real assessment items. */
export default async function WorkStylePage() {
  await requireUser();
  const gate = await loadGate();
  const items = shuffle(WORK_STYLE.filter((w) => gate.visible(workStyleMeta(w)))).slice(0, 10).map((w) => {
    const perm = shuffle([0, 1, 2, 3]);
    return { id: w.id, perm, scenario: w.scenario, options: perm.map((k) => w.options[k]) };
  });
  return (
    <div className="space-y-5">
      <div>
        <Link href="/oa" className="text-sm text-muted hover:text-text">← Online assessments</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Work-style practice</h1>
        <p className="text-sm text-muted">{WORK_STYLE.length} original scenarios mapped to Amazon&apos;s publicly listed Leadership Principles. They are written for practice and are not items from any real assessment. Pick the response closest to what you would do to see which principle it shows and why.</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">{items.map((w, i) => <WorkStyleCard key={w.id} n={i + 1} {...w} />)}</div>
      <Link href="/oa/work-style" className={buttonClasses("secondary")}>New set</Link>
    </div>
  );
}
