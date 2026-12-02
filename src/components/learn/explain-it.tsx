"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, CircleDashed, Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { gradeExplain } from "@/app/actions/explain";
import type { KeyPointResult } from "@/lib/learn/keypoints";

type SR = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean; lang: string };

/** Type (or speak, with the browser's recognition) a 30–90 second answer; graded on key points that must be quoted. */
export function ExplainIt({ id, q }: { id: string; q: string }) {
  const [answer, setAnswer] = useState("");
  const [res, setRes] = useState<KeyPointResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [listening, setListening] = useState<SR | null>(null);
  const [pending, start] = useTransition();
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  const mic = () => {
    if (listening) { listening.stop(); return; }
    const Ctor = (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;
    if (!Ctor) { setErr("Speech recognition isn't available in this browser — type your answer instead."); return; }
    const r = new Ctor();
    r.continuous = true; r.interimResults = false; r.lang = "en-IN";
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(" "); setAnswer(t); };
    r.onend = () => setListening(null);
    r.start(); setListening(r);
  };

  return (
    <div className="space-y-2 rounded-lg border border-border p-3" data-testid="explain-it">
      <p className="text-sm font-medium">{q}</p>
      <Textarea rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Answer the way you'd say it in an interview (about 60–150 words)." aria-label={`Your answer: ${q}`} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={pending || words < 3} onClick={() => start(async () => { const r = await gradeExplain({ id, answer }); if (r.ok && r.result) { setRes(r.result); setErr(null); } else setErr(r.message ?? "Grading failed."); })}>{pending ? "Checking…" : "Check my answer"}</Button>
        <Button size="sm" variant="ghost" onClick={mic} aria-pressed={Boolean(listening)}>{listening ? <MicOff className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}{listening ? "Stop" : "Speak"}</Button>
        <span className="text-xs text-muted">{words} words</span>
      </div>
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      {res && (
        <div className="space-y-1 text-sm" data-testid="explain-result">
          <p className="font-medium">{res.covered.length}/{res.covered.length + res.missed.length} key points covered</p>
          <ul className="space-y-1">
            {res.covered.map((c) => <li key={c.id} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Covered" /><span>{c.point}<span className="block text-xs italic text-muted">&ldquo;{c.quote}&rdquo;</span></span></li>)}
            {res.missed.map((m) => <li key={m.id} className="flex gap-2 text-muted"><CircleDashed className="mt-0.5 size-4 shrink-0" aria-label="Missed" />{m.point}</li>)}
          </ul>
          {res.missed.length > 0 && <p className="text-xs text-muted">Missed points were added to your revision deck.</p>}
        </div>
      )}
    </div>
  );
}
