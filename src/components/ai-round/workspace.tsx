"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Bot, Clock, FileCode2, FileText, FlaskConical, Loader2, Send, ShieldOff, GitCompare, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { cn } from "@/lib/utils";
import { logAiEvents, runAiVisible, saveAiFiles, submitAiRound } from "@/app/actions/ai-round";
import { runRepoTests, warmRunner } from "@/lib/ai-round/py-runner";
import { hunks, lineDiff } from "@/lib/ai-round/diff";
import { canonicalTestId, STACKS, type AiMode, type Stack } from "@/lib/ai-round/types";

const CodeEditor = dynamic(() => import("@/components/dsa/code-editor").then((m) => m.CodeEditor), { ssr: false, loading: () => <p className="p-3 text-sm text-muted">Loading editor…</p> });

type Props = {
  id: string; title: string; stack: Stack; mode: AiMode; deadline: number; serverNow: number;
  original: Record<string, string>; files: Record<string, string>; version: number; visibleTotal: number; hiddenTotal: number;
};
type Ev = { type: "run" | "run_all" | "open_file" | "edit" | "paste" | "test_modified" | "tab_blur"; payload: Record<string, unknown> };
type Msg = { role: "you" | "ai"; text: string; blocked?: boolean };

const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function AiRoundWorkspace(p: Props) {
  const router = useRouter();
  const [files, setFiles] = useState(p.files);
  const filesRef = useRef(files);
  useEffect(() => { filesRef.current = files; });
  const paths = useMemo(() => Object.keys(p.original).sort((a, b) => (a.includes("/") === b.includes("/") ? a.localeCompare(b) : a.includes("/") ? 1 : -1)), [p.original]);
  const [open, setOpen] = useState<string[]>(["TICKET.md"]);
  const [active, setActive] = useState("TICKET.md");
  const [showDiff, setShowDiff] = useState(false);
  const [skew] = useState(() => p.serverNow - Date.now());
  const [left, setLeft] = useState(p.deadline - p.serverNow);
  const [readOnly, setReadOnly] = useState(false);
  const [saveNote, setSaveNote] = useState("Saved");
  const version = useRef(p.version);
  const dirty = useRef(false);
  const queue = useRef<Ev[]>([]);
  const edited = useRef(new Set<string>());
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const f = () => setNarrow(window.innerWidth < 900); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const st = STACKS[p.stack];
  useEffect(() => { if (st.runsIn === "browser") warmRunner(); }, [st.runsIn]);

  const push = (e: Ev) => { queue.current.push(e); };
  const flushEvents = useCallback(async () => { const batch = queue.current.splice(0, 20); if (batch.length) await logAiEvents(p.id, batch).catch(() => { queue.current.unshift(...batch); }); }, [p.id]);

  const save = useCallback(async () => {
    if (!dirty.current || readOnly) return;
    dirty.current = false;
    setSaveNote("Saving…");
    const r = await saveAiFiles(p.id, filesRef.current, version.current).catch(() => null);
    if (r && r.ok) { version.current = r.version; setSaveNote("Saved"); }
    else if (r && "conflict" in r && r.conflict) { setReadOnly(true); setSaveNote("Opened in another tab — this one is now read-only."); }
    else if (r && "closed" in r && r.closed) { setReadOnly(true); setSaveNote("Time's up — submitting."); }
    else { dirty.current = true; setSaveNote(r && "error" in r && r.error ? r.error : "Couldn't save — retrying"); }
  }, [p.id, readOnly]);

  useEffect(() => { const t = setInterval(() => { void save(); void flushEvents(); }, 5000); return () => clearInterval(t); }, [save, flushEvents]);
  useEffect(() => {
    const onVis = () => { if (document.hidden) { push({ type: "tab_blur", payload: {} }); void save(); void flushEvents(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [save, flushEvents]);

  // ── timer & submit ──
  const [submitting, startSubmit] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const sent = useRef(false);
  const submit = useCallback(() => {
    if (sent.current) return;
    sent.current = true; setConfirm(false); setSubmitMsg(null);
    startSubmit(async () => {
      await flushEvents();
      const r = await submitAiRound(p.id, readOnly ? null : filesRef.current, version.current);
      if ("done" in r && r.done) router.push(`/ai-round/${p.id}/report`);
      else { sent.current = false; setSubmitMsg(("message" in r && r.message) || ("error" in r && r.error) || "Submit failed — try again."); }
    });
  }, [p.id, readOnly, router, flushEvents]);
  useEffect(() => {
    const t = setInterval(() => { const ms = p.deadline - (Date.now() + skew); setLeft(ms); if (ms <= 0) submit(); }, 500);
    return () => clearInterval(t);
  }, [p.deadline, skew, submit]);

  // ── files ──
  const openFile = (path: string) => {
    if (!open.includes(path)) setOpen((o) => [...o, path]);
    setActive(path); setShowDiff(false);
    push({ type: "open_file", payload: { path } });
  };
  const change = (path: string, text: string) => {
    if (readOnly) return;
    setFiles((f) => ({ ...f, [path]: text }));
    dirty.current = true;
    if (!edited.current.has(path)) { edited.current.add(path); push({ type: "edit", payload: { path } }); if (path.startsWith("tests/")) push({ type: "test_modified", payload: { path } }); }
  };
  const changed = (path: string) => files[path] !== p.original[path];

  // ── tests ──
  const [running, setRunning] = useState(false);
  const [runStatus, setRunStatus] = useState("");
  const [results, setResults] = useState<Record<string, boolean> | null>(null);
  const [output, setOutput] = useState("");
  const run = async () => {
    if (running) return;
    setRunning(true); setOutput("");
    await save();
    if (st.runsIn === "server") {
      // Node/Java: the free code judge runs the original visible tests; the server logs the run itself.
      setRunStatus(p.stack === "java" ? "Compiling and running on the code judge…" : "Running on the code judge…");
      const r = await runAiVisible(p.id, filesRef.current).catch(() => ({ status: "unavailable" as const, results: {}, output: "Couldn't reach the server. Your work is saved — try again." }));
      setRunning(false); setRunStatus("");
      setOutput(r.output);
      setResults(r.status === "ok" ? r.results : null);
      return;
    }
    const r = await runRepoTests(Object.fromEntries(Object.entries(filesRef.current).filter(([k]) => k.endsWith(".py"))), { onStatus: setRunStatus });
    setRunning(false); setRunStatus("");
    setOutput(r.output);
    if (r.status === "ok") {
      const canon = Object.fromEntries(Object.entries(r.results).map(([k, v]) => [canonicalTestId(k), v]));
      setResults(canon);
      const vis = Object.entries(canon).filter(([k]) => k.startsWith("visible::"));
      push({ type: "run_all", payload: { passed: vis.filter(([, ok]) => ok).length, total: p.visibleTotal, failing: vis.filter(([, ok]) => !ok).map(([k]) => k) } });
    } else setResults(null);
    void flushEvents();
  };
  const visResults = results ? Object.entries(results).filter(([k]) => k.startsWith("visible::")) : [];
  const passing = visResults.filter(([, ok]) => ok).length;

  if (narrow) return <div className="rounded-xl border border-border bg-surface p-6 text-sm" role="status">This round needs a wider screen (at least 900 px) for the editor, tests and assistant side by side. Your timer is running — open it on a laptop or desktop. You can read reports on any screen.</div>;

  const content = files[active] ?? "";
  const isCode = /\.(py|js|java)$/.test(active);
  return (
    <div className="flex h-[calc(100dvh-5rem)] min-h-[36rem] flex-col gap-2" data-testid="ai-round">
      <header className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-2">
        <div className="min-w-0"><p className="text-xs text-muted" data-testid="ai-stack">AI-assisted repo round · {st.label}</p><h1 className="truncate font-semibold">{p.title}</h1></div>
        <span data-testid="ai-mode" className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", p.mode === "off" ? "bg-surface-3 text-muted" : "bg-accent-soft text-accent")}>{p.mode === "off" ? "AI: OFF" : "AI: HINT-ONLY"}</span>
        <span role="timer" aria-label="Time left" data-testid="ai-timer" className={cn("ml-auto flex items-center gap-1 font-mono text-lg tabular-nums", left < 5 * 60_000 && "text-danger")}><Clock className="size-4" aria-hidden />{fmt(left)}</span>
        <span className="text-xs text-muted" aria-live="polite">{saveNote}</span>
        <Button size="sm" onClick={() => setConfirm(true)} disabled={submitting}>{submitting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}Submit</Button>
      </header>
      <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs" data-testid="ai-banner">Practice round ({p.mode === "off" ? "AI-OFF" : "AI-ON"}). In real Amazon interviews GenAI is NOT allowed unless the invite says so. Make the failing tests pass without changing the tests or the test runner — edited tests and runner files are restored when you submit.</p>
      {submitMsg && <p role="alert" className="text-sm text-danger">{submitMsg}</p>}
      {submitting && <p role="status" className="text-sm text-muted">Grading on the server with the hidden tests (usually 5–20 s)…</p>}

      <div className={cn("grid min-h-0 flex-1 gap-2", p.mode === "off" ? "grid-cols-[13rem_minmax(0,1fr)]" : "grid-cols-[13rem_minmax(0,1fr)_20rem]")}>
        <nav aria-label="Files" className="min-h-0 overflow-auto rounded-xl border border-border bg-surface p-2 text-sm">
          <ul className="space-y-0.5">
            {paths.map((path) => (
              <li key={path}>
                <button type="button" onClick={() => openFile(path)} className={cn("flex w-full items-center gap-1.5 rounded px-2 py-1 text-left", active === path ? "bg-accent-soft" : "hover:bg-surface-2")} aria-current={active === path ? "true" : undefined}>
                  {/\.(py|js|java)$/.test(path) ? <FileCode2 className="size-3.5 shrink-0 text-muted" aria-hidden /> : <FileText className="size-3.5 shrink-0 text-muted" aria-hidden />}
                  <span className="truncate font-mono text-xs">{path}</span>
                  {changed(path) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-accent" aria-label="changed" />}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 px-2 text-[11px] text-muted">Hidden tests: run on Submit only.</p>
        </nav>

        <section aria-label="Editor and tests" className="grid min-h-0 grid-rows-[auto_minmax(0,3fr)_minmax(0,2fr)] gap-2">
          <div role="tablist" aria-label="Open files" className="flex flex-wrap items-center gap-1">
            {open.map((path) => <button key={path} role="tab" aria-selected={active === path} onClick={() => { setActive(path); setShowDiff(false); }} className={cn("rounded-md border px-2 py-1 font-mono text-xs", active === path ? "border-accent bg-accent-soft" : "border-border text-muted")}>{path}{changed(path) ? " •" : ""}</button>)}
            {changed(active) && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setShowDiff((v) => !v)} aria-pressed={showDiff}><GitCompare className="size-3.5" aria-hidden />{showDiff ? "Edit" : "Diff vs original"}</Button>}
          </div>
          <div className="min-h-0 overflow-hidden rounded-xl border border-border bg-surface">
            {showDiff ? (
              <pre className="h-full overflow-auto p-3 font-mono text-xs leading-5" data-testid="ai-diff">
                {hunks(lineDiff(p.original[active] ?? "", content)).map((l, i) => l.kind === "gap" ? <div key={i} className="text-muted">⋯</div> : <div key={i} className={l.kind === "add" ? "bg-success/15" : l.kind === "del" ? "bg-danger/15" : ""}>{l.kind === "add" ? "+ " : l.kind === "del" ? "- " : "  "}{l.text}</div>)}
              </pre>
            ) : isCode ? (
              <CodeEditor key={active} value={content} language={st.language} onChange={(t) => change(active, t)} onPaste={(n) => { if (n >= 200) push({ type: "paste", payload: { chars: n, path: active } }); }} readOnly={readOnly} label={`Editor: ${active}`} />
            ) : <pre className="h-full overflow-auto whitespace-pre-wrap p-3 text-sm">{content}</pre>}
          </div>
          <div className="flex min-h-0 flex-col rounded-xl border border-border bg-surface">
            <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
              <FlaskConical className="size-4 text-accent" aria-hidden />
              <Button size="sm" variant="secondary" onClick={() => void run()} disabled={running} data-testid="run-tests">{running ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}Run all visible tests</Button>
              <span className="text-xs text-muted" aria-live="polite" data-testid="ai-run-summary">{running ? runStatus : results ? `${passing} of ${p.visibleTotal} visible tests passing` : `${st.runsIn === "browser" ? "Runs in your browser" : "Runs on the free code judge (one run every 8 s)"} · ${p.visibleTotal} visible, ${p.hiddenTotal} hidden (on Submit)`}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-2 text-xs">
              {visResults.length > 0 && <ul className="mb-2 space-y-0.5">{visResults.map(([k, ok]) => <li key={k} className="flex items-center gap-1.5 font-mono">{ok ? <CheckCircle2 className="size-3.5 text-success" aria-label="pass" /> : <XCircle className="size-3.5 text-danger" aria-label="fail" />}{k.split("::")[1]}</li>)}</ul>}
              {output && <pre className="whitespace-pre-wrap font-mono text-[11px] text-muted">{output}</pre>}
            </div>
          </div>
        </section>

        {p.mode !== "off" ? <AssistantPanel id={p.id} activePath={active} activeContent={content} /> : null}
      </div>
      {p.mode === "off" && <p className="flex items-center gap-1.5 text-xs text-muted"><ShieldOff className="size-3.5" aria-hidden />AI-OFF: no assistant in this round, like most real interviews.</p>}

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Submit your fix?"
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Keep working</Button><Button onClick={submit}>Submit</Button></>}>
        The server runs the original visible tests plus the hidden tests on your app code. You can&apos;t keep editing after this.{visResults.length === 0 ? " You haven't run the full visible suite yet — running it first is part of the process score." : ""}
      </Dialog>
    </div>
  );
}

function AssistantPanel({ id, activePath, activeContent }: { id: string; activePath: string; activeContent: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true); setDraft("");
    setMsgs((m) => [...m, { role: "you", text }]);
    const res = await fetch(`/api/ai-round/${id}/assist`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text, openPath: activePath, openContent: activeContent }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setMsgs((m) => [...m, { role: "ai", text: data.reply ?? data.error ?? "The assistant didn't answer. The test runner still works.", blocked: data.blocked }]);
    setBusy(false);
  };
  return (
    <aside aria-label="Assistant" className="flex min-h-0 flex-col rounded-xl border border-border bg-surface" data-testid="assistant">
      <p className="flex items-center gap-1.5 border-b border-border px-3 py-2 text-sm font-medium"><Bot className="size-4 text-accent" aria-hidden />Assistant <span className="ml-auto text-[11px] font-normal text-muted">sees: the open file, tests, README, ticket</span></p>
      <ol className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-sm" aria-live="polite">
        {msgs.length === 0 && <li className="text-xs text-muted">Ask what a test checks, where something is handled, or what a function does. In HINT-ONLY mode it won&apos;t write the fix.</li>}
        {msgs.map((m, i) => <li key={i} className={cn("whitespace-pre-wrap rounded-lg px-3 py-2", m.role === "you" ? "ml-6 bg-accent-soft" : "mr-6 bg-surface-2")} data-testid={m.role === "ai" ? "assistant-reply" : undefined}>{m.text}{m.blocked && <span className="mt-1 block text-[11px] text-muted">A code answer was blocked (HINT-ONLY).</span>}</li>)}
        {busy && <li className="flex items-center gap-1.5 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" aria-hidden />Thinking…</li>}
      </ol>
      <form className="flex gap-2 border-t border-border p-2" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <label htmlFor="assist-input" className="sr-only">Ask the assistant</label>
        <input id="assist-input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={8000} disabled={busy} className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1.5 text-sm" placeholder="Ask about the code…" />
        <Button size="sm" type="submit" disabled={busy || !draft.trim()}>Ask</Button>
      </form>
    </aside>
  );
}
