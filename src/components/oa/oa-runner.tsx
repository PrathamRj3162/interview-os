"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Clock, Eye, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { ProblemPanel, EditorPanel } from "@/components/dsa/panels";
import { useDsaWorkspace } from "@/components/dsa/use-dsa-workspace";
import { noteTabSwitch, saveOaAnswers, submitOaSection } from "@/app/actions/oa";
import type { Lang, Problem } from "@/lib/dsa/types";
import { cn } from "@/lib/utils";

type Mcq = { topic: string; q: string; options: string[] };
export type OaRunnerProps = {
  id: string; presetName: string; idx: number; sectionNames: string[];
  section: { id: string; name: string; kind: string; count: number };
  deadline: number; serverNow: number; tabSwitches: number;
  mcq?: { items: Mcq[]; saved: Record<string, number> };
  coding?: { problem: Problem; language: Lang; code: string }[];
};

const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** Exam mode: hard timer with auto-submit, no AI, no paste into the editor, tab switches counted for you only. */
export function OaRunner(p: OaRunnerProps) {
  const router = useRouter();
  const [skew] = useState(() => p.serverNow - Date.now());
  const [left, setLeft] = useState(() => p.deadline - p.serverNow);
  const [answers, setAnswers] = useState<Record<string, number>>(p.mcq?.saved ?? {});
  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; });
  const [tabs, setTabs] = useState(p.tabSwitches);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const sent = useRef(false);
  const [notice, setNotice] = useState("");

  const submit = useCallback((auto: boolean) => {
    if (sent.current) return;
    sent.current = true;
    setConfirm(false);
    start(async () => {
      await submitOaSection(p.id, p.idx, p.mcq ? answersRef.current : null, auto);
      router.refresh();
    });
  }, [p.id, p.idx, p.mcq, router]);

  useEffect(() => {
    const t = setInterval(() => {
      const ms = p.deadline - (Date.now() + skew);
      setLeft(ms);
      if (ms <= 0) submit(true);
    }, 250);
    return () => clearInterval(t);
  }, [p.deadline, skew, submit]);

  const mins = Math.ceil(left / 60_000);
  useEffect(() => { if (mins === 5 || mins === 1) setNotice(`${mins} minute${mins === 1 ? "" : "s"} left in this section.`); }, [mins]); // eslint-disable-line react-hooks/set-state-in-effect -- timed announcement

  useEffect(() => {
    const onVis = () => { if (document.hidden) { setTabs((n) => n + 1); void noteTabSwitch(p.id); } };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [p.id]);

  // Debounced autosave of MCQ answers.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pick = (i: number, choice: number) => {
    setAnswers((a) => ({ ...a, [String(i)]: choice }));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveOaAnswers(p.id, p.idx, answersRef.current), 800);
  };

  const unanswered = p.mcq ? p.mcq.items.length - Object.keys(answers).length : 0;
  const low = left < 60_000;
  return (
    <div className="space-y-4" data-testid="oa-runner">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs text-muted">{p.presetName} · Section {p.idx + 1} of {p.sectionNames.length}</p>
          <h1 className="truncate font-semibold" data-testid="oa-section-name">{p.section.name}</h1>
        </div>
        <span role="timer" aria-label="Time left in this section" data-testid="oa-timer" className={cn("ml-auto flex items-center gap-1.5 font-mono text-lg tabular-nums", low ? "text-danger" : "text-text")}>
          <Clock className="size-4" aria-hidden />{fmt(left)}
        </span>
        <span className="flex items-center gap-1 text-xs text-muted" title="Only you can see this. It's shown on your result page to help you practise exam discipline." data-testid="oa-tabs"><Eye className="size-3.5" aria-hidden />Tab switches: {tabs}</span>
        <Button size="sm" variant="ghost" onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Full screen"><Maximize2 className="size-4" aria-hidden /></Button>
        <Button size="sm" onClick={() => setConfirm(true)} disabled={pending}><Send className="size-3.5" aria-hidden />{p.idx === p.sectionNames.length - 1 ? "Finish" : "Submit section"}</Button>
        <p aria-live="assertive" className="sr-only">{notice}</p>
      </header>

      {pending && <p role="status" className="text-sm text-muted">Submitting this section…</p>}

      {p.mcq && (
        <div className="space-y-4">
          <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
            {p.mcq.items.map((_, i) => <a key={i} href={`#q${i + 1}`} className={cn("grid size-8 place-items-center rounded-md border text-xs", answers[String(i)] != null ? "border-accent bg-accent-soft" : "border-border text-muted")}>{i + 1}</a>)}
          </nav>
          {p.mcq.items.map((it, i) => (
            <fieldset key={i} id={`q${i + 1}`} className="space-y-2 rounded-xl border border-border p-4" data-testid="oa-question">
              <legend className="sr-only">Question {i + 1}</legend>
              <p className="whitespace-pre-line text-sm"><span className="mr-1 font-mono text-muted">{i + 1}.</span>{it.q}</p>
              {it.options.map((o, k) => (
                <label key={k} className={cn("flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm", answers[String(i)] === k ? "border-accent bg-accent-soft" : "border-border hover:bg-surface-2")}>
                  <input type="radio" name={`q${i}`} className="mt-1" checked={answers[String(i)] === k} onChange={() => pick(i, k)} disabled={pending} />
                  <span>{o}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}

      {p.coding && <CodingSection id={p.id} problems={p.coding} disabled={pending} />}

      <Dialog open={confirm} onClose={() => setConfirm(false)} title={p.idx === p.sectionNames.length - 1 ? "Finish the assessment?" : "Submit this section?"}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Keep working</Button><Button onClick={() => submit(false)}>Submit</Button></>}>
        You can&apos;t come back to this section.{unanswered > 0 ? ` ${unanswered} question${unanswered === 1 ? " is" : "s are"} unanswered (no negative marking).` : ""}{p.coding ? " Only code you submitted counts; your best submission per problem is scored." : ""}
      </Dialog>
    </div>
  );
}

function CodingSection({ id, problems, disabled }: { id: string; problems: { problem: Problem; language: Lang; code: string }[]; disabled: boolean }) {
  const [tab, setTab] = useState(0);
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Problems" className="flex flex-wrap gap-2">
        {problems.map((x, i) => <button key={x.problem.slug} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={cn("rounded-md border px-3 py-1.5 text-sm", tab === i ? "border-accent bg-accent-soft font-medium" : "border-border text-muted")}>Problem {i + 1}</button>)}
      </div>
      {problems.map((x, i) => <div key={x.problem.slug} hidden={tab !== i}><OaProblem attemptId={id} {...x} disabled={disabled} /></div>)}
      <p className="text-xs text-muted">Scoring: each problem counts the share of hidden tests your best submission passes. No AI help is available in an assessment.</p>
    </div>
  );
}

function OaProblem({ attemptId, problem, language, code, disabled }: { attemptId: string; problem: Problem; language: Lang; code: string; disabled: boolean }) {
  const ws = useDsaWorkspace(`oa:${attemptId}:${problem.slug}`, { problem, phase: "code", language, code, hintsUsed: 0 },
    { run: `/api/oa/${attemptId}/run?slug=${problem.slug}`, save: `/api/oa/${attemptId}/save?slug=${problem.slug}` });
  return (
    <div className="grid gap-3 lg:h-[72vh] lg:grid-cols-2">
      <div className="h-[60vh] lg:h-full"><ProblemPanel problem={problem} /></div>
      <div className="h-[70vh] lg:h-full"><EditorPanel ws={ws} disabled={disabled} exam /></div>
    </div>
  );
}
