"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveReportFeedback } from "@/app/actions/debrief";

/** "Was this feedback accurate?" — used to check the evaluator against what candidates actually experienced. */
export function FeedbackAccurate({ id, initial }: { id: string; initial: "yes" | "partly" | "no" | null }) {
  const [v, setV] = useState(initial);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const send = (a: "yes" | "partly" | "no") => start(async () => { setV(a); const r = await saveReportFeedback({ id, accurate: a, note }); setSaved(r.ok); });
  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface p-4 text-sm" data-testid="feedback-accurate">
      <p className="font-medium">Was this feedback accurate?</p>
      <div className="flex flex-wrap gap-2">
        {(["yes", "partly", "no"] as const).map((a) => <Button key={a} size="sm" variant={v === a ? "primary" : "secondary"} disabled={pending} onClick={() => send(a)} aria-pressed={v === a}>{a === "yes" ? "Yes" : a === "partly" ? "Partly" : "No"}</Button>)}
      </div>
      {v && v !== "yes" && (
        <div className="flex gap-2">
          <label htmlFor="fa-note" className="sr-only">What was wrong?</label>
          <input id="fa-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1.5" placeholder="What did it get wrong? (optional)" />
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => send(v)}>Send</Button>
        </div>
      )}
      {saved && <p role="status" className="text-xs text-success">Thanks — this helps calibrate the reports.</p>}
    </div>
  );
}
