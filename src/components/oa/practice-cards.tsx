"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { checkAptitude, checkWorkStyle } from "@/app/actions/oa";
import { cn } from "@/lib/utils";

type Verdict = { correct: boolean; best: number; note: string; tag?: string };

function Choices({ name, options, picked, verdict, onPick, disabled }: { name: string; options: string[]; picked: number | null; verdict: Verdict | null; onPick: (i: number) => void; disabled: boolean }) {
  return (
    <fieldset className="space-y-1.5" disabled={disabled || Boolean(verdict)}>
      <legend className="sr-only">Options</legend>
      {options.map((o, i) => (
        <label key={i} className={cn("flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm",
          verdict && i === verdict.best ? "border-success bg-success/10" : verdict && i === picked ? "border-danger bg-danger/10" : picked === i ? "border-accent" : "border-border hover:bg-surface-2")}>
          <input type="radio" name={name} className="mt-1" checked={picked === i} onChange={() => onPick(i)} />
          <span>{o}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Feedback({ v }: { v: Verdict }) {
  return (
    <div role="status" className="space-y-1 text-sm">
      <p className={cn("flex items-center gap-1.5 font-medium", v.correct ? "text-success" : "text-danger")}>{v.correct ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}{v.correct ? "Correct" : "Not quite"}{v.tag && <span className="font-normal text-muted">· {v.tag}</span>}</p>
      <p className="text-muted">{v.note}</p>
    </div>
  );
}

export function AptitudeCard({ n, topic, seed, q, options }: { n: number; topic: string; seed: number; q: string; options: string[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [v, setV] = useState<Verdict | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2 rounded-lg border border-border p-4" data-testid="apt-card">
      <p className="whitespace-pre-line text-sm"><span className="mr-1 font-mono text-muted">{n}.</span>{q}</p>
      <Choices name={`apt-${seed}`} options={options} picked={picked} verdict={v} disabled={pending}
        onPick={(i) => { setPicked(i); start(async () => { const r = await checkAptitude(topic, seed, i); if (!("error" in r)) setV({ correct: r.correct, best: r.answer, note: r.solution }); }); }} />
      {v && <Feedback v={v} />}
    </div>
  );
}

export function WorkStyleCard({ n, id, perm, scenario, options }: { n: number; id: string; perm: number[]; scenario: string; options: string[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [v, setV] = useState<Verdict | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2 rounded-lg border border-border p-4" data-testid="ws-card">
      <p className="text-sm"><span className="mr-1 font-mono text-muted">{n}.</span>{scenario}</p>
      <Choices name={`ws-${id}`} options={options} picked={picked} verdict={v} disabled={pending}
        onPick={(i) => { setPicked(i); start(async () => { const r = await checkWorkStyle(id, perm, i); if (!("error" in r)) setV({ correct: r.correct, best: r.best, note: r.why, tag: r.lp }); }); }} />
      {v && <Feedback v={v} />}
    </div>
  );
}
