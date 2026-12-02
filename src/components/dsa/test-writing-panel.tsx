"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, XCircle, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProblemPanel } from "./panels";
import { checkTests } from "@/app/actions/dsa-formats";
import type { Problem } from "@/lib/dsa/types";
import type { TestLineResult } from "@/lib/dsa/test-writing";

/** Write-the-tests round: problem + correct reference (read-only) + your tests, checked against planted bugs. */
export function TestWritingPanel({ interviewId, problem, source, initialTests, disabled }: { interviewId: string; problem: Problem; source: string; initialTests: string; disabled?: boolean }) {
  const [tests, setTests] = useState(initialTests);
  const [res, setRes] = useState<{ lines: TestLineResult[]; valid: number; caught: number; total: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const example = problem.examples[0];
  return (
    <div className="grid min-h-0 gap-3 lg:grid-rows-[minmax(0,1fr)_minmax(0,1.3fr)]" data-testid="test-writing">
      <div className="grid min-h-0 gap-3 md:grid-cols-2">
        <div className="min-h-48"><ProblemPanel problem={problem} /></div>
        <section aria-label="Implementation under test" className="flex min-h-48 flex-col rounded-xl border border-border bg-surface">
          <p className="border-b border-border px-3 py-2 text-xs text-muted">A correct implementation. Your tests should pass on it — and fail on buggy versions of it.</p>
          <pre className="min-h-0 flex-1 overflow-auto p-3 font-mono text-xs leading-5">{source}</pre>
        </section>
      </div>
      <section aria-label="Your tests" className="flex min-h-0 flex-col gap-2 rounded-xl border border-border bg-surface p-3">
        <label htmlFor="tw-tests" className="flex items-center gap-2 text-sm font-medium"><FlaskConical className="size-4 text-accent" aria-hidden />Your tests <span className="font-normal text-xs text-muted">— one per line: <code className="font-mono">[args…] =&gt; expected</code>{example ? <>, e.g. <code className="font-mono">{JSON.stringify(example.input)} =&gt; {JSON.stringify(example.output)}</code></> : null}</span></label>
        <textarea id="tw-tests" value={tests} onChange={(e) => setTests(e.target.value)} disabled={disabled} spellCheck={false} rows={8}
          className="min-h-32 flex-1 rounded-md border border-border bg-bg p-2 font-mono text-xs" placeholder={"# Lines starting with # are comments\n[[], 1] => 0"} />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" disabled={pending || disabled} onClick={() => start(async () => {
            const r = await checkTests(interviewId, tests);
            if (r.ok && r.lines) { setRes({ lines: r.lines, valid: r.valid!, caught: r.caught!, total: r.total! }); setErr(null); } else setErr(r.message ?? "Check failed.");
          })}>{pending ? "Checking…" : "Check my tests"}</Button>
          {res && <span role="status" className="text-sm" data-testid="tw-summary">{res.valid} valid test{res.valid === 1 ? "" : "s"} · catches <span className="font-mono tabular-nums">{res.caught}/{res.total}</span> planted bugs</span>}
          {err && <span role="alert" className="text-sm text-danger">{err}</span>}
        </div>
        {res && res.lines.some((l) => !l.ok) && (
          <ul className="max-h-32 space-y-0.5 overflow-auto text-xs">
            {res.lines.map((l) => <li key={l.line} className="flex gap-1.5">{l.ok ? <CheckCircle2 className="size-3.5 text-success" aria-label="Valid" /> : <XCircle className="size-3.5 text-danger" aria-label="Invalid" />}Line {l.line}: {l.message}</li>)}
          </ul>
        )}
        <p className="text-[11px] text-muted">Tests are data — they run against our implementation and its bug variants on the server. Which bugs your tests miss is shown in the report.</p>
      </section>
    </div>
  );
}
