"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, FormMessage } from "@/components/ui/form";
import { saveStory } from "@/app/actions/stories";
import type { ActionState } from "@/app/actions/types";

export type StoryFields = { id?: string; title: string; situation: string; task: string; action: string; result: string; metrics: string };
const EMPTY: StoryFields = { title: "", situation: "", task: "", action: "", result: "", metrics: "" };

/** Guided STAR form: one box per part, with prompts for the details interviewers dig into. */
export function StoryForm({ story = EMPTY }: { story?: StoryFields }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveStory, {});
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" data-testid="story-form">
      {story.id && <input type="hidden" name="id" value={story.id} />}
      <Field label="Title" htmlFor="s-title" hint="A few words you'll recognise, e.g. 'Cut checkout latency during a sale'." error={e.title}><Input id="s-title" name="title" defaultValue={story.title} maxLength={120} /></Field>
      <Field label="Situation" htmlFor="s-sit" hint="Where, when and what was going on. Keep it to 2–3 sentences." error={e.situation}><Textarea id="s-sit" name="situation" rows={3} defaultValue={story.situation} /></Field>
      <Field label="Task" htmlFor="s-task" hint="What you specifically were responsible for, and what made it hard." error={e.task}><Textarea id="s-task" name="task" rows={2} defaultValue={story.task} /></Field>
      <Field label="Action" htmlFor="s-act" hint="What YOU did, step by step: decisions, who you convinced, what you tried that didn't work. Use 'I', not 'we'." error={e.action}><Textarea id="s-act" name="action" rows={6} defaultValue={story.action} /></Field>
      <Field label="Result" htmlFor="s-res" hint="What changed, and what you learned or would do differently." error={e.result}><Textarea id="s-res" name="result" rows={3} defaultValue={story.result} /></Field>
      <Field label="Metrics (optional)" htmlFor="s-met" hint="Numbers that prove the result: %, time saved, users, revenue, bugs." error={e.metrics}><Input id="s-met" name="metrics" defaultValue={story.metrics} maxLength={500} /></Field>
      {state?.message && <FormMessage kind={state?.ok ? "success" : "error"}>{state?.message}</FormMessage>}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : story.id ? "Save changes" : "Save story"}</Button>
    </form>
  );
}
