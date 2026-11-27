import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadGate } from "@/lib/content/gate";
import { SQL_QUESTIONS, sqlMeta } from "@/lib/sql/questions";
import { SQL_SCHEMAS } from "@/lib/sql/schemas";

export const metadata: Metadata = { title: "SQL lab" };

export default async function SqlLabIndex() {
  const { supabase } = await requireUser();
  const gate = await loadGate();
  const { data: done } = await supabase.from("user_progress").select("item_slug").eq("item_type", "lesson").like("item_slug", "sql:%").eq("status", "completed");
  const solved = new Set((done ?? []).map((d) => d.item_slug.slice(4)));
  const visible = SQL_QUESTIONS.filter((q) => gate.visible(sqlMeta(q)));
  return (
    <div className="space-y-6">
      <div>
        <Link href="/fundamentals" className="text-sm text-muted hover:text-text">← CS fundamentals</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">SQL lab</h1>
        <p className="text-sm text-muted">Write real queries against small seeded databases running in your browser (Postgres via PGlite). Any query that returns the right rows passes. {solved.size}/{visible.length} solved.</p>
      </div>
      {visible.length === 0 && <Card><p className="text-sm text-muted">SQL questions are being reviewed and will appear here soon.</p></Card>}
      {SQL_SCHEMAS.map((s) => {
        const qs = visible.filter((q) => q.schema === s.slug);
        return qs.length > 0 && (
          <section key={s.slug} className="space-y-2">
            <h2 className="text-lg font-medium">{s.title}</h2>
            <p className="text-xs text-muted">{s.description}</p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {qs.map((q) => (
                <li key={q.slug}><Link href={`/fundamentals/sql/${q.slug}`} className="block h-full rounded-[var(--radius-lg)]"><Card className="h-full p-3 transition-colors hover:border-accent/60">
                  <p className="flex items-center gap-1.5 text-sm font-medium">{solved.has(q.slug) && <CheckCircle2 className="size-4 text-success" aria-label="Solved" />}{q.title}</p>
                  <p className="mt-1 flex flex-wrap gap-1"><Badge>{q.level}</Badge>{q.topics.slice(0, 2).map((t) => <Badge key={t}>{t}</Badge>)}{gate.preview(sqlMeta(q)) && <Badge>Preview</Badge>}</p>
                </Card></Link></li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
