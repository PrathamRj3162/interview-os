import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InterviewRoom } from "@/components/interview/room";
import { mcContextFor, type McWorkspace } from "@/lib/mc/server";
import { requireUser } from "@/lib/supabase/server";
import { loadInterview, loadTurns } from "@/lib/interview/server";
import { KINDS, PERSONAS, CHARACTERS } from "@/lib/interview/config";
import { dsaContextFor, loadEvents, asPhase, initialWorkspace, type Workspace } from "@/lib/dsa/server";
import { STRESS } from "@/lib/dsa/stress";
import { sttAvailable } from "@/lib/voice/server";
import { getProblem } from "@/lib/dsa/bank";
import { MUTATION_BY_SLUG } from "@/lib/dsa/mutations";

export const metadata: Metadata = { title: "Interview" };

export default async function InterviewRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const iv = await loadInterview(supabase, id);
  if (!iv) notFound();
  if (iv.status === "completed") redirect(`/interview/${id}/report`);
  const turns = await loadTurns(supabase, id);
  const dsa = dsaContextFor(iv);
  let dsaInit;
  if (dsa) {
    const ws = (iv.workspace as Workspace | null) ?? initialWorkspace(dsa.problem, iv.language);
    const hintsUsed = (await loadEvents(supabase, id)).filter((e) => e.type === "hint").length;
    dsaInit = { problem: { ...dsa.problem, hasStress: dsa.problem.slug in STRESS }, phase: asPhase(iv.phase), language: ws.language, code: ws.code, hintsUsed };
  }
  // Machine coding: the problem statement is client-safe; hidden tests stay on the server.
  const mcCtx = mcContextFor(iv);
  const mcWs = iv.workspace as McWorkspace | null;
  const mcInit = mcCtx && mcWs ? {
    problem: mcCtx.problem, language: mcWs.language, files: mcWs.files, plan: mcCtx.plan, startedAt: iv.started_at,
    phase: (iv.phase === "review" || iv.phase === "wrap" ? iv.phase : "build") as "build" | "review" | "wrap",
    revealed: Boolean(iv.mc_snapshot),
  } : undefined;
  const fmt = iv.format as { type?: string; index?: number; slug?: string } | null | undefined;
  const twProblem = iv.kind === "test_writing" && fmt?.slug ? getProblem(fmt.slug) : null;
  const tw = twProblem && MUTATION_BY_SLUG[twProblem.slug] ? { problem: twProblem, source: MUTATION_BY_SLUG[twProblem.slug].source, tests: String((iv.workspace as { tests?: string } | null)?.tests ?? "") } : undefined;
  const title = dsa ? `${iv.kind === "debugging" ? "Debugging round" : iv.kind === "dsa_pair" ? "Two-problem round" : iv.kind === "dsa_ai" ? "DSA with a copilot" : "DSA round"} · ${dsa.problem.title}` : twProblem ? `Write the tests · ${twProblem.title}` : mcCtx ? `Machine coding · ${mcCtx.problem.title}` : KINDS[iv.kind]?.name ?? "Interview";
  return (
    <InterviewRoom
      id={id}
      title={title}
      personaName={PERSONAS[iv.persona] ? `${CHARACTERS[iv.persona].first} · ${PERSONAS[iv.persona].name}` : "Interviewer"}
      personaId={iv.persona}
      mode={iv.mode}
      inputMode={iv.input_mode === "voice" ? "voice" : "text"}
      sttServer={sttAvailable()}
      coding={KINDS[iv.kind]?.coding ?? false}
      durationMin={iv.duration_min}
      startedAt={iv.started_at}
      initialTurns={turns.map((t) => ({ id: t.id, role: t.role, content: t.content, code: t.code, board: t.board }))}
      dsa={dsaInit}
      mc={mcInit}
      pair={iv.kind === "dsa_pair" ? { index: fmt?.index ?? 0 } : undefined}
      lockLanguage={iv.kind === "debugging" || iv.kind === "dsa_ai"}
      aiMode={iv.kind === "dsa_ai" ? "full" : "off"}
      tw={tw}
      designPhase={iv.kind === "hld" ? iv.phase ?? "requirements" : undefined}
      board={["hld", "lld"].includes(iv.kind) ? { initialElements: ((iv.workspace as { board?: { elements?: Record<string, unknown>[] } } | null)?.board?.elements) ?? [] } : undefined}
    />
  );
}
