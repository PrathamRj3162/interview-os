"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { checkPredict } from "@/app/actions/explain";

export function PredictCard({ id, title, code, done }: { id: string; title: string; code: string; done: boolean }) {
  const [answer, setAnswer] = useState("");
  const [res, setRes] = useState<{ correct: boolean; output: string; why: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2 rounded-lg border border-border p-3" data-testid="predict-card">
      <p className="flex items-center gap-1.5 text-sm font-medium">{(done || res?.correct) && <CheckCircle2 className="size-4 text-success" aria-label="Solved" />}{title}</p>
      <pre className="overflow-auto rounded bg-bg p-2 font-mono text-xs leading-5">{code}</pre>
      <Textarea rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} className="font-mono text-xs" placeholder="Exact output, one line per printed line" aria-label={`Predicted output: ${title}`} />
      <Button size="sm" disabled={pending || !answer.trim()} onClick={() => start(async () => { const r = await checkPredict({ id, answer }); if (r.ok) setRes({ correct: Boolean(r.correct), output: r.output!, why: r.why! }); })}>Check</Button>
      {res && (
        <div className="space-y-1 text-sm" role="status">
          <p className={`flex items-center gap-1.5 ${res.correct ? "text-success" : "text-danger"}`}>{res.correct ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}{res.correct ? "Correct" : "Not quite — the actual output:"}</p>
          {!res.correct && <pre className="rounded bg-bg p-2 font-mono text-xs">{res.output}</pre>}
          <p className="text-xs text-muted">{res.why}</p>
        </div>
      )}
    </div>
  );
}
