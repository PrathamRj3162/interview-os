"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, CircleDashed, Mic, MicOff, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { gradeRetell, mapStory } from "@/app/actions/stories";
import type { StoryMapping } from "@/lib/behavioral/themes";
import type { KeyPointResult } from "@/lib/learn/keypoints";
import type { RetellFacts } from "@/lib/behavioral/retell";

/** Maps the story to themes; each theme shows the exact words in your story that earned it. */
export function MapStory({ id, mapping, stale }: { id: string; mapping: StoryMapping | null; stale: boolean }) {
  const [m, setM] = useState(mapping);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2" data-testid="story-mapping">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => start(async () => { const r = await mapStory(id); if (r.ok && r.mapping) { setM(r.mapping); setErr(null); } else setErr(r.message ?? "Mapping failed."); })} disabled={pending}>
          {pending ? "Mapping…" : m ? "Map again" : "Map to principles and values"}
        </Button>
        {stale && m && <span className="text-xs text-warning">You edited the story after it was mapped.</span>}
      </div>
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      {m && (m.themes.length ? (
        <ul className="space-y-1.5 text-sm">
          {m.themes.map((t) => <li key={t.id} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /><span><span className="font-medium">{t.label}</span><span className="block text-xs italic text-muted">&ldquo;{t.quote}&rdquo;</span></span></li>)}
        </ul>
      ) : <p className="text-sm text-muted">No theme was clearly shown in the story&apos;s own words. Add the specific decisions you made.</p>)}
      {m && <p className="text-xs text-muted">A theme counts only when the story&apos;s own words show it; each one is backed by a quote we checked.{m.dropped > 0 ? ` ${m.dropped} unsupported claim(s) were discarded.` : ""}</p>}
    </div>
  );
}

type SR = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean; lang: string };

/** Tell the story in two minutes without looking; graded on the STAR parts you recalled. */
export function RetellDrill({ id }: { id: string }) {
  const [text, setText] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [left, setLeft] = useState(120);
  const [res, setRes] = useState<{ result: KeyPointResult; facts: RetellFacts } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mic, setMic] = useState<SR | null>(null);
  const [pending, start] = useTransition();
  const elapsed = useRef(0);

  useEffect(() => {
    if (startedAt == null) return;
    const t = setInterval(() => { elapsed.current = (Date.now() - startedAt) / 1000; setLeft(Math.max(0, 120 - Math.floor(elapsed.current))); }, 250);
    return () => clearInterval(t);
  }, [startedAt]);

  const finish = () => {
    mic?.stop();
    const secs = elapsed.current || 1;
    setStartedAt(null);
    start(async () => { const r = await gradeRetell(id, text, secs); if (r.ok && r.result && r.facts) { setRes({ result: r.result, facts: r.facts }); setErr(null); } else setErr(r.message ?? "Grading failed."); });
  };
  const speak = () => {
    if (mic) { mic.stop(); return; }
    const Ctor = (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;
    if (!Ctor) { setErr("Speech recognition isn't available in this browser — type instead."); return; }
    const r = new Ctor(); r.continuous = true; r.interimResults = false; r.lang = "en-IN";
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setMic(null);
    r.start(); setMic(r);
  };

  return (
    <div className="space-y-2" data-testid="retell-drill">
      {startedAt == null && !pending ? (
        <Button size="sm" variant="secondary" onClick={() => { setText(""); setRes(null); setLeft(120); elapsed.current = 0; setStartedAt(Date.now()); }}><Timer className="size-4" aria-hidden />Start the 2-minute retell</Button>
      ) : (
        <>
          <p role="timer" aria-label="Time left" className={`font-mono tabular-nums ${left <= 15 ? "text-danger" : ""}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
          <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell it as you would in the interview, without looking at your notes." aria-label="Your retell" />
          <div className="flex gap-2">
            <Button size="sm" onClick={finish} disabled={pending}>{pending ? "Checking…" : "Done"}</Button>
            <Button size="sm" variant="ghost" onClick={speak} aria-pressed={Boolean(mic)}>{mic ? <MicOff className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}{mic ? "Stop" : "Speak"}</Button>
          </div>
        </>
      )}
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      {res && (
        <div className="space-y-2 text-sm" data-testid="retell-result">
          <p className="font-medium">{res.result.covered.length}/{res.result.covered.length + res.result.missed.length} STAR parts recalled</p>
          <ul className="space-y-1">
            {res.result.covered.map((c) => <li key={c.id} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Recalled" /><span>{c.point.split(" — ")[0]}<span className="block text-xs italic text-muted">&ldquo;{c.quote}&rdquo;</span></span></li>)}
            {res.result.missed.map((m) => <li key={m.id} className="flex gap-2 text-muted"><CircleDashed className="mt-0.5 size-4 shrink-0" aria-label="Missed" />{m.point.split(" — ")[0]} — missing</li>)}
          </ul>
          <ul className="list-disc pl-5 text-xs text-muted">
            <li>{res.facts.seconds}s{res.facts.overTime ? " — over two minutes; trim the situation" : " — within two minutes"} · {res.facts.words} words ({res.facts.wpm} per minute)</li>
            <li>Numbers recalled: {res.facts.numbersInStory.length ? `${res.facts.numbersRecalled.length}/${res.facts.numbersInStory.length}` : "your story has no numbers yet — add metrics"}</li>
            <li>&ldquo;I&rdquo; {res.facts.iCount} vs &ldquo;we&rdquo; {res.facts.weCount}{res.facts.weCount > res.facts.iCount ? " — say more about what you did" : ""}</li>
          </ul>
        </div>
      )}
    </div>
  );
}
