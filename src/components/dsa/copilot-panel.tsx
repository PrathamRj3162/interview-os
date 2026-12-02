"use client";

import { useState } from "react";
import { Bot, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Msg = { role: "you" | "ai"; text: string; code?: string | null };

/** DSA-with-copilot round: a FULL-mode copilot that may be subtly wrong on purpose. You apply its code yourself. */
export function CopilotPanel({ interviewId }: { interviewId: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true); setDraft("");
    setMsgs((m) => [...m, { role: "you", text }]);
    const res = await fetch(`/api/interview/${interviewId}/copilot`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setMsgs((m) => [...m, { role: "ai", text: data.text ?? data.error ?? "The copilot didn't answer.", code: data.code ?? null }]);
    setBusy(false);
  };
  return (
    <section aria-label="Copilot" className="flex h-full min-h-0 flex-col rounded-xl border border-border bg-surface" data-testid="copilot">
      <p className="flex items-center gap-1.5 border-b border-border px-3 py-2 text-sm font-medium"><Bot className="size-4 text-accent" aria-hidden />Copilot <span className="ml-auto rounded-full bg-accent-soft px-2 py-0.5 text-[11px] text-accent">AI: FULL</span></p>
      <p className="border-b border-border bg-warning/10 px-3 py-1.5 text-[11px]">This copilot is sometimes subtly wrong on purpose. Catching it is the test: run edge cases and work out the complexity yourself.</p>
      <ol className="min-h-0 flex-1 space-y-2 overflow-auto p-3 text-sm" aria-live="polite">
        {msgs.length === 0 && <li className="text-xs text-muted">Ask how to approach it, or ask for code. Plan first — the interviewer will ask how you checked what you used.</li>}
        {msgs.map((m, i) => (
          <li key={i} className={m.role === "you" ? "ml-6 rounded-lg bg-accent-soft px-3 py-2" : "mr-2 rounded-lg bg-surface-2 px-3 py-2"} data-testid={m.role === "ai" ? "copilot-reply" : undefined}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.code && (
              <div className="mt-2">
                <pre className="max-h-64 overflow-auto rounded bg-bg p-2 font-mono text-[11px] leading-4">{m.code}</pre>
                <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(m.code!)}><Copy className="size-3.5" aria-hidden />Copy</Button>
              </div>
            )}
          </li>
        ))}
        {busy && <li className="flex items-center gap-1.5 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" aria-hidden />Thinking…</li>}
      </ol>
      <form className="flex gap-2 border-t border-border p-2" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <label htmlFor="copilot-input" className="sr-only">Ask the copilot</label>
        <input id="copilot-input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000} disabled={busy} className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1.5 text-sm" placeholder="Ask the copilot…" />
        <Button size="sm" type="submit" disabled={busy || !draft.trim()}>Ask</Button>
      </form>
    </section>
  );
}
