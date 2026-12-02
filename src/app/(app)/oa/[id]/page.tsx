import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { loadAttempt, settle } from "@/lib/oa/server";
import { clientMcq, deadlineOf, mcqItems } from "@/lib/oa/engine";
import { getProblem } from "@/lib/dsa/bank";
import { starterCode } from "@/lib/dsa/harness";
import { isLang } from "@/lib/dsa/server";
import { OaRunner } from "@/components/oa/oa-runner";
import type { Lang } from "@/lib/dsa/types";

export const metadata: Metadata = { title: "Assessment" };
export const dynamic = "force-dynamic";
/** Request time (server components render once per request). */
const requestNow = () => Date.now();

/** The exam room. Timers live on the server: opening this page auto-submits any section whose time ran out. */
export default async function OaAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const a = await loadAttempt(id, user.id);
  if (!a) notFound();
  const row = await settle(a.row, a.preset);
  if (row.status === "completed") redirect(`/oa/${id}/result`);
  const idx = row.current_section;
  const s = row.sections[idx];
  const now = requestNow();
  const deadline = deadlineOf(s) ?? now;
  const { data: prof } = await supabase.from("profiles").select("preferred_language").eq("id", user.id).maybeSingle();
  const lang: Lang = isLang(prof?.preferred_language) ? prof.preferred_language : "python";
  const saved = row.answers[s.id];
  const common = { id, presetName: a.preset.name, idx, sectionNames: row.sections.map((x) => x.name), section: { id: s.id, name: s.name, kind: s.kind, count: s.count }, deadline, serverNow: now, tabSwitches: row.tab_switches };
  if (s.kind === "coding") {
    const coding = (s.problems ?? []).flatMap((slug) => {
      const problem = getProblem(slug);
      if (!problem) return [];
      const c = saved?.coding?.[slug];
      const language = isLang(c?.language) ? c.language : lang;
      return [{ problem, language, code: c?.code ?? starterCode(problem, language) }];
    });
    return <OaRunner key={idx} {...common} coding={coding} />;
  }
  return <OaRunner key={idx} {...common} mcq={{ items: clientMcq(mcqItems(a.preset, s.id, row.secret)), saved: saved?.mcq ?? {} }} />;
}
