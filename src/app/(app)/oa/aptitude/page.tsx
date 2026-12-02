import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { GENERATORS, GEN_BY_TOPIC, generate, aptitudeMeta } from "@/lib/aptitude/generators";
import { loadGate } from "@/lib/content/gate";
import { AptitudeCard } from "@/components/oa/practice-cards";

export const metadata: Metadata = { title: "Aptitude practice" };
export const dynamic = "force-dynamic";
const randomSeeds = (n: number) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 2 ** 30));
const SECTIONS = [["numerical", "Numerical ability"], ["reasoning", "Logical reasoning"], ["verbal", "Verbal ability"]] as const;

/** Untimed topic practice. Questions come from templates with fresh numbers each time; answers are checked on the server. */
export default async function AptitudePage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  await requireUser();
  const gate = await loadGate();
  const { topic } = await searchParams;
  const gen = topic && gate.visible(aptitudeMeta(topic)) ? GEN_BY_TOPIC[topic] : undefined;
  if (gen) {
    const seeds = randomSeeds(10);
    const qs = seeds.map((seed) => ({ seed, ...generate(gen.topic, seed) }));
    return (
      <div className="space-y-5">
        <div>
          <Link href="/oa/aptitude" className="text-sm text-muted hover:text-text">← All aptitude topics</Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{gen.label}</h1>
          <p className="text-sm text-muted">10 questions with fresh numbers each time. Pick an answer to see the worked solution.</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">{qs.map((q, i) => <AptitudeCard key={q.seed} n={i + 1} topic={gen.topic} seed={q.seed} q={q.q} options={q.options} />)}</div>
        <Link href={`/oa/aptitude?topic=${gen.topic}`} className={buttonClasses("secondary")}>New set</Link>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div>
        <Link href="/oa" className="text-sm text-muted hover:text-text">← Online assessments</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Aptitude practice</h1>
        <p className="text-sm text-muted">{GENERATORS.length} topics. Every question is generated from a template with new numbers, so you can practise as long as you like.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SECTIONS.map(([k, name]) => (
          <Card key={k} className="space-y-2">
            <h2 className="font-semibold">{name}</h2>
            <ul className="space-y-1 text-sm">{GENERATORS.filter((g) => g.section === k && gate.visible(aptitudeMeta(g.topic))).map((g) => <li key={g.topic}><Link href={`/oa/aptitude?topic=${g.topic}`} className="text-accent hover:underline">{g.label}</Link></li>)}</ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
