import type { Metadata } from "next";
import Link from "next/link";
import { Card, Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadGate } from "@/lib/content/gate";
import { LESSONS, SUBJECTS, lessonMeta, type SubjectId } from "@/lib/learn/lessons";

export const metadata: Metadata = { title: "Lessons" };

export default async function LessonsIndex() {
  await requireUser();
  const gate = await loadGate();
  const visible = LESSONS.filter((l) => gate.visible(lessonMeta(l)));
  return (
    <div className="space-y-6">
      <div>
        <Link href="/fundamentals" className="text-sm text-muted hover:text-text">← CS fundamentals</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Lessons</h1>
        <p className="text-sm text-muted">Short pages with the concept, a diagram, a 30-second interview answer, likely follow-ups and traps — then explain it yourself and get graded on the key points.</p>
      </div>
      {visible.length === 0 && <Card><p className="text-sm text-muted">Lessons are being reviewed and will appear here soon.</p></Card>}
      {(Object.keys(SUBJECTS) as SubjectId[]).map((s) => {
        const ls = visible.filter((l) => l.subject === s);
        return ls.length > 0 && (
          <section key={s} className="space-y-2">
            <h2 className="text-lg font-medium">{SUBJECTS[s]}</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ls.map((l) => (
                <li key={l.slug}><Link href={`/fundamentals/learn/${l.slug}`} className="block h-full rounded-[var(--radius-lg)]"><Card className="h-full p-3 transition-colors hover:border-accent/60">
                  <p className="text-sm font-medium">{l.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{l.concept}</p>
                  {gate.preview(lessonMeta(l)) && <Badge className="mt-2">Preview</Badge>}
                </Card></Link></li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
