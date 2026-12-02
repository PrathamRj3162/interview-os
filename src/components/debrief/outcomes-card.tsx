"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { logOutcome, deleteOutcome } from "@/app/actions/debrief";

type Row = { id: string; company: string; stage: string; outcome: string; happened_on: string; note: string };
const STAGES: [string, string][] = [["oa", "Online assessment"], ["phone", "Phone screen"], ["technical", "Technical round"], ["onsite", "Onsite / loop"], ["hr", "HR round"], ["final", "Final round"]];
const OUTCOMES: [string, string][] = [["passed", "Passed"], ["rejected", "Rejected"], ["pending", "Waiting"], ["offer", "Offer"]];

/** Real interview outcomes: logged by you, compared with your practice results over time. */
export function OutcomesCard({ rows, today }: { rows: Row[]; today: string }) {
  const [state, action, pending] = useActionState(logOutcome, {});
  return (
    <Card className="space-y-3" data-testid="outcomes">
      <h2 className="font-medium">Real interview outcomes</h2>
      <p className="text-xs text-muted">Log what actually happened in real interviews. It stays private to you, and over time it shows whether your practice results predicted the real ones.</p>
      <form action={action} className="grid gap-2 text-sm sm:grid-cols-5">
        <label className="sr-only" htmlFor="oc-company">Company</label>
        <input id="oc-company" name="company" required maxLength={60} placeholder="Company" className="rounded-md border border-border bg-bg px-2 py-1.5 sm:col-span-2" />
        <label className="sr-only" htmlFor="oc-stage">Stage</label>
        <select id="oc-stage" name="stage" className="rounded-md border border-border bg-bg px-2 py-1.5">{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <label className="sr-only" htmlFor="oc-outcome">Result</label>
        <select id="oc-outcome" name="outcome" className="rounded-md border border-border bg-bg px-2 py-1.5">{OUTCOMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <label className="sr-only" htmlFor="oc-date">Date</label>
        <input id="oc-date" name="happened_on" type="date" required defaultValue={today} max={today} className="rounded-md border border-border bg-bg px-2 py-1.5" />
        <label className="sr-only" htmlFor="oc-note">Note</label>
        <input id="oc-note" name="note" maxLength={500} placeholder="Note (optional)" className="rounded-md border border-border bg-bg px-2 py-1.5 sm:col-span-4" />
        <Button type="submit" size="sm" disabled={pending}>Log it</Button>
      </form>
      {state?.message && <p role="status" className="text-xs text-muted">{state.message}</p>}
      {rows.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-1.5">
              <span className="font-medium">{r.company}</span>
              <span className="text-xs text-muted">{STAGES.find(([v]) => v === r.stage)?.[1]} · {r.happened_on}</span>
              <span className="ml-auto text-xs">{OUTCOMES.find(([v]) => v === r.outcome)?.[1]}</span>
              <form action={deleteOutcome.bind(null, r.id)}><button type="submit" aria-label={`Delete ${r.company} outcome`} className="text-muted hover:text-danger"><Trash2 className="size-3.5" aria-hidden /></button></form>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
