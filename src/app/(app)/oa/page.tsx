import type { Metadata } from "next";
import Link from "next/link";
import { Timer, Calculator, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button, buttonClasses } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { presetList, sectionQuestionCount, totalMinutes } from "@/lib/oa/presets";
import { overallPct, type PublicSection, type SectionResult } from "@/lib/oa/engine";
import { startOa } from "@/app/actions/oa";

export const metadata: Metadata = { title: "Online assessments" };
export const dynamic = "force-dynamic";

/** Exam-mode practice: timed sections, auto-submit, no AI, section-wise results. */
export default async function OaHubPage() {
  const { supabase } = await requireUser();
  const { data: attempts } = await supabase.from("oa_attempts").select("id, preset, status, sections, results, started_at").order("started_at", { ascending: false }).limit(20);
  const presets = presetList();
  const open = (attempts ?? []).find((x) => x.status === "in_progress");
  const name = (slug: string) => presets.find((p) => p.slug === slug)?.name ?? slug;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Online assessments</h1>
        <p className="text-sm text-muted">Exam mode: a hard timer per section with auto-submit, no AI help, no pasting into the editor, hidden-test partial scoring and no negative marking. Presets are approximate &ldquo;style practice&rdquo; based on public candidate reports — patterns change, and nothing here is a real test or a real cut-off.</p>
      </div>
      {open && (
        <Card className="flex flex-wrap items-center gap-3 border-accent">
          <p className="text-sm">You have a {name(open.preset)} in progress. Its timer keeps running.</p>
          <Link href={`/oa/${open.id}`} className={buttonClasses("primary", "sm", "ml-auto")}>Resume</Link>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {presets.map((p) => (
          <Card key={p.slug} className="flex flex-col gap-3" data-testid={`preset-${p.slug}`}>
            <div>
              <h2 className="flex items-center gap-2 font-semibold"><Timer className="size-4 text-accent" aria-hidden />{p.name}</h2>
              <p className="mt-1 text-sm text-muted">{p.blurb}</p>
            </div>
            <ul className="space-y-0.5 text-xs text-muted">{p.sections.map((s) => <li key={s.id}>{s.name}: {sectionQuestionCount(s)} {s.kind === "coding" ? "problems" : "questions"} · {s.minutes} min</li>)}</ul>
            <p className="text-xs text-muted">{totalMinutes(p)} min in total · pattern last reviewed {p.lastReviewed}</p>
            <form action={startOa} className="mt-auto">
              <input type="hidden" name="preset" value={p.slug} />
              <Button type="submit" size="sm" disabled={Boolean(open)}>Start</Button>
            </form>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold"><Calculator className="size-4 text-accent" aria-hidden />Aptitude practice</h2>
          <p className="text-sm text-muted">Numerical, reasoning and verbal topics with worked solutions and fresh numbers every time.</p>
          <Link href="/oa/aptitude" className={buttonClasses("secondary", "sm")}>Practise by topic</Link>
        </Card>
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold"><Users className="size-4 text-accent" aria-hidden />Work-style practice</h2>
          <p className="text-sm text-muted">Original workplace scenarios mapped to Amazon&apos;s public Leadership Principles, with the reasoning behind each answer.</p>
          <Link href="/oa/work-style" className={buttonClasses("secondary", "sm")}>Practise scenarios</Link>
        </Card>
      </div>
      {(attempts ?? []).some((x) => x.status === "completed") && (
        <section aria-labelledby="hist-h" className="space-y-2">
          <h2 id="hist-h" className="text-lg font-medium">Your attempts</h2>
          <Card className="p-0">
            <ul className="divide-y divide-border text-sm">
              {(attempts ?? []).filter((x) => x.status === "completed").map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-2">
                  <Link href={`/oa/${x.id}/result`} className="hover:underline">{name(x.preset)}</Link>
                  <span className="text-xs text-muted">{new Date(x.started_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                  <span className="ml-auto font-mono tabular-nums">{overallPct(x.sections as PublicSection[], x.results as Record<string, SectionResult>)}%</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}
