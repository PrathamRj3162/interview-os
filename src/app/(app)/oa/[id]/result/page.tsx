import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, XCircle, Eye, CalendarCheck } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { loadAttempt, settle } from "@/lib/oa/server";
import { mcqItems, overallPct, sectionPct, weakAreas, type PublicSection, type SectionResult } from "@/lib/oa/engine";
import { GEN_BY_TOPIC } from "@/lib/aptitude/generators";

export const metadata: Metadata = { title: "Assessment result" };
export const dynamic = "force-dynamic";

const topicLabel = (t: string) => GEN_BY_TOPIC[t]?.label ?? t;
const mmss = (s: number) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;

/** Section-wise results: score, accuracy, speed, topic breakdown, answer review and your trend on this preset. */
export default async function OaResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const a = await loadAttempt(id, user.id);
  if (!a) notFound();
  const row = await settle(a.row, a.preset);
  if (row.status !== "completed") redirect(`/oa/${id}`);
  const overall = overallPct(row.sections, row.results);
  const weak = weakAreas(row.sections, row.results);
  const { data: past } = await supabase.from("oa_attempts").select("id, sections, results, completed_at").eq("preset", row.preset).eq("status", "completed").order("completed_at", { ascending: false }).limit(6);
  const trend = (past ?? []).map((p) => ({ id: p.id as string, at: p.completed_at as string, pct: overallPct(p.sections as PublicSection[], p.results as Record<string, SectionResult>) })).reverse();

  return (
    <div className="space-y-6" data-testid="oa-result">
      <div>
        <Link href="/oa" className="text-sm text-muted hover:text-text">← Online assessments</Link>
        {row.loop_id && <Link href={`/loops/${row.loop_id}`} className="ml-3 text-sm font-medium text-accent hover:underline" data-testid="back-to-loop">Continue your loop →</Link>}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{a.preset.name} · result</h1>
        <p className="text-sm text-muted">Completed {new Date(row.completed_at!).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. Practice only: the pattern is approximate and these scores say nothing about any company&apos;s real cut-off.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-xs text-muted">Overall</p><p className="font-mono text-3xl tabular-nums" data-testid="oa-overall">{overall}%</p><p className="text-xs text-muted">Mean of section scores.</p></Card>
        <Card><p className="flex items-center gap-1 text-xs text-muted"><Eye className="size-3.5" aria-hidden />Tab switches</p><p className="font-mono text-3xl tabular-nums">{row.tab_switches}</p><p className="text-xs text-muted">Only you see this. Real proctored tests may flag switching away.</p></Card>
        <Card>
          <p className="text-xs text-muted">Your trend on this preset</p>
          <ol className="mt-1 flex items-end gap-1.5" aria-label="Overall score of your recent attempts, oldest first">
            {trend.map((t) => <li key={t.id} className="flex flex-col items-center gap-1"><span className={`w-6 rounded-sm ${t.id === id ? "bg-accent" : "bg-surface-3"}`} style={{ height: `${Math.max(4, t.pct * 0.6)}px` }} aria-hidden /><span className="font-mono text-[10px] tabular-nums">{t.pct}%</span></li>)}
          </ol>
          {trend.length > 1 && <p className="mt-1 text-xs text-muted">{trend.at(-1)!.pct - trend.at(-2)!.pct >= 0 ? "+" : ""}{trend.at(-1)!.pct - trend.at(-2)!.pct} points vs your previous attempt.</p>}
        </Card>
      </div>

      <section aria-labelledby="sec-h" className="space-y-3">
        <h2 id="sec-h" className="text-lg font-medium">Sections</h2>
        {row.sections.map((s) => {
          const r = row.results[s.id];
          if (!r) return null;
          return (
            <Card key={s.id} className="space-y-3" data-testid="oa-section-result">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{s.name}</h3>
                <span className="font-mono tabular-nums">{sectionPct(r)}%</span>
                {r.auto && <Badge tone="warning">Auto-submitted when time ran out</Badge>}
                <span className="ml-auto text-xs text-muted">Time used {mmss(r.secondsUsed)} of {r.minutes} min</span>
              </div>
              {r.kind === "mcq" ? (
                <>
                  <p className="text-sm">
                    <span data-testid="oa-score">{r.correct}/{r.total} correct</span> · accuracy {r.attempted ? Math.round((100 * r.correct) / r.attempted) : 0}% of {r.attempted} attempted
                    · speed {r.attempted ? Math.round(r.secondsUsed / r.attempted) : 0}s per attempted question
                  </p>
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-normal">Topic</th><th className="py-1 font-normal">Correct</th></tr></thead>
                    <tbody>{Object.entries(r.byTopic).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).map(([t, [c, n]]) => <tr key={t} className="border-t border-border"><td className="py-1">{topicLabel(t)}</td><td className="py-1 font-mono tabular-nums">{c}/{n}</td></tr>)}</tbody>
                  </table>
                  <Review preset={a.preset} section={s} secret={row.secret} picked={row.answers[s.id]?.mcq ?? {}} />
                </>
              ) : (
                <ul className="space-y-1 text-sm">
                  {r.problems.map((p) => (
                    <li key={p.slug} className="flex flex-wrap items-center gap-2">
                      {p.total && p.passed === p.total ? <CheckCircle2 className="size-4 text-success" aria-label="Solved" /> : <XCircle className="size-4 text-danger" aria-label="Not fully solved" />}
                      <Link href={`/dsa/${p.slug}`} className="hover:underline">{p.title}</Link>
                      <Badge>{p.difficulty}</Badge>
                      <span className="font-mono tabular-nums text-muted">{p.submitted ? `${p.passed}/${p.total} tests` : "not submitted"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </section>

      {weak.length > 0 && (
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-medium"><CalendarCheck className="size-4" aria-hidden />Added to your study plan</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">{weak.map((w) => <li key={w.label}><Link href={w.link} className="text-accent hover:underline">{w.label}</Link> <span className="text-muted">— {w.why}</span></li>)}</ul>
          <Link href="/planner" className={buttonClasses("secondary", "sm")}>Open the planner</Link>
        </Card>
      )}
    </div>
  );
}

function Review({ preset, section, secret, picked }: { preset: Parameters<typeof mcqItems>[0]; section: PublicSection; secret: Parameters<typeof mcqItems>[2]; picked: Record<string, number> }) {
  const items = mcqItems(preset, section.id, secret);
  return (
    <details className="rounded-lg border border-border">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Review answers and worked solutions</summary>
      <ol className="space-y-3 border-t border-border p-3 text-sm">
        {items.map((it, i) => {
          const p = picked[String(i)];
          return (
            <li key={i} className="space-y-1">
              <p className="whitespace-pre-line"><span className="mr-1 font-mono text-muted">{i + 1}.</span>{it.q}</p>
              <p className={p === it.answer ? "text-success" : "text-danger"}>{p == null ? "Not answered" : `Your answer: ${it.options[p]}`}{p !== it.answer && <span className="text-text"> · Correct: {it.options[it.answer]}</span>}</p>
              <p className="text-muted">{it.solution}</p>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
