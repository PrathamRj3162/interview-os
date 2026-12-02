import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadGate } from "@/lib/content/gate";
import { PREDICT, predictMeta, type PredictLang } from "@/lib/learn/predict";
import { PredictCard } from "@/components/learn/predict-card";

export const metadata: Metadata = { title: "Predict the output" };
const LANGS: [PredictLang, string][] = [["java", "Java"], ["javascript", "JavaScript"], ["python", "Python"], ["cpp", "C++"]];

/** Code-output puzzles interviewers love; every expected output was verified by running the code. */
export default async function PredictPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { supabase } = await requireUser();
  const gate = await loadGate();
  const { lang = "java" } = await searchParams;
  const { data: done } = await supabase.from("user_progress").select("item_slug").eq("item_type", "lesson").like("item_slug", "predict:%").eq("status", "completed");
  const solved = new Set((done ?? []).map((d) => d.item_slug.slice(8)));
  const items = PREDICT.filter((p) => p.lang === lang && gate.visible(predictMeta(p)));
  return (
    <div className="space-y-5">
      <div>
        <Link href="/fundamentals" className="text-sm text-muted hover:text-text">← CS fundamentals</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Predict the output</h1>
        <p className="text-sm text-muted">Read the code, write exactly what it prints. Every expected output was checked by running the code.</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">{LANGS.map(([k, l]) => <Link key={k} href={`/fundamentals/predict?lang=${k}`} className={k === lang ? "font-medium text-accent" : "text-muted hover:text-text"}>{l}</Link>)}</div>
      </div>
      {items.length === 0 ? <Card><p className="text-sm text-muted">These puzzles are being reviewed and will appear here soon.</p></Card>
        : <div className="grid gap-3 lg:grid-cols-2">{items.map((p) => <PredictCard key={p.id} id={p.id} title={p.title} code={p.code} done={solved.has(p.id)} />)}</div>}
    </div>
  );
}
