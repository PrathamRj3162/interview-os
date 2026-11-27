import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadGate } from "@/lib/content/gate";
import { SQL_QUESTION_BY_SLUG, sqlMeta } from "@/lib/sql/questions";
import { SQL_SCHEMA_BY_SLUG } from "@/lib/sql/schemas";
import { SqlLab } from "@/components/sql/sql-lab";
import { ReportButton } from "@/components/content/report-button";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: SQL_QUESTION_BY_SLUG[(await params).slug]?.title ?? "SQL" };
}

export default async function SqlQuestionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const q = SQL_QUESTION_BY_SLUG[slug];
  if (!q) notFound();
  const { supabase, user } = await requireUser();
  const gate = await loadGate();
  const meta = sqlMeta(q);
  if (!gate.visible(meta)) notFound();
  const schema = SQL_SCHEMA_BY_SLUG[q.schema];
  const { data: p } = await supabase.from("user_progress").select("status").eq("user_id", user.id).eq("item_type", "lesson").eq("item_slug", `sql:${slug}`).maybeSingle();
  const tables = [...schema.ddl.matchAll(/create table (\w+)/g)].map((m) => m[1]);
  return (
    <article className="space-y-4">
      <div>
        <Link href="/fundamentals/sql" className="text-sm text-muted hover:text-text">← SQL lab</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{q.title}</h1>
        <p className="mt-1 flex flex-wrap gap-1"><Badge>{q.level}</Badge><Badge>{schema.title}</Badge>{q.topics.map((t) => <Badge key={t}>{t}</Badge>)}{gate.preview(meta) && <Badge>Preview — not live</Badge>}</p>
        <p className="mt-3">{q.prompt}</p>
        {q.ordered && <p className="mt-1 text-xs text-muted">Row order matters for this one.</p>}
      </div>
      <SqlLab slug={slug} schemaSql={schema.ddl + schema.seed} tables={tables} reference={q.reference} ordered={Boolean(q.ordered)} index={q.index} solved={p?.status === "completed"} />
      <div className="flex justify-end"><ReportButton itemId={meta.id} version={meta.version} title={q.title} /></div>
    </article>
  );
}
