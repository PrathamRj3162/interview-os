import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadGate } from "@/lib/content/gate";
import { LESSON_BY_SLUG, SUBJECTS, lessonMeta, type SubjectId } from "@/lib/learn/lessons";
import { ExplainIt } from "@/components/learn/explain-it";
import { ReportButton } from "@/components/content/report-button";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: LESSON_BY_SLUG[(await params).slug]?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = LESSON_BY_SLUG[slug];
  if (!l) notFound();
  await requireUser();
  const gate = await loadGate();
  const meta = lessonMeta(l);
  if (!gate.visible(meta)) notFound();
  return (
    <article className="space-y-4">
      <div>
        <Link href="/fundamentals/learn" className="text-sm text-muted hover:text-text">← Lessons</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{l.title}</h1>
        <p className="mt-1 flex gap-1"><Badge>{SUBJECTS[l.subject as SubjectId]}</Badge>{gate.preview(meta) && <Badge>Preview — not live</Badge>}</p>
      </div>
      <Card className="space-y-3 p-4">
        <p className="text-sm leading-6">{l.concept}</p>
        <pre className="overflow-auto rounded-lg bg-bg p-3 font-mono text-xs leading-5" aria-label="Diagram">{l.diagram}</pre>
      </Card>
      <details className="rounded-[var(--radius-lg)] border border-border bg-surface" data-testid="answer30">
        <summary className="cursor-pointer px-4 py-3 font-medium">Your 30-second answer (try saying it first)</summary>
        <p className="border-t border-border px-4 py-3 text-sm leading-6">{l.answer30}</p>
      </details>
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="p-4"><h2 className="font-medium">Likely follow-ups</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{l.followUps.map((x) => <li key={x}>{x}</li>)}</ul></Card>
        <Card className="p-4"><h2 className="font-medium">Traps</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{l.traps.map((x) => <li key={x}>{x}</li>)}</ul></Card>
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-medium">Explain it</h2>
        <p className="text-xs text-muted">A key point counts only if your own words cover it — the grader has to quote you, and we check every quote. One AI request per check.</p>
        {l.explain.map((e) => <ExplainIt key={e.id} id={e.id} q={e.q} />)}
      </section>
      <div className="flex justify-end"><ReportButton itemId={meta.id} version={meta.version} title={l.title} /></div>
    </article>
  );
}
