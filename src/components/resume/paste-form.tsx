"use client";

import { useActionState } from "react";
import { pasteResume } from "@/app/actions/resume";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/form";

export function PasteForm() {
  const [state, action, pending] = useActionState(pasteResume, null);
  return (
    <form action={action} className="space-y-3">
      <Field label="Name (optional)" htmlFor="paste-name"><Input id="paste-name" name="name" maxLength={80} placeholder="Backend resume" /></Field>
      <Field label="Resume text" htmlFor="paste-text"><Textarea id="paste-text" name="text" required rows={10} maxLength={60000} placeholder="Copy everything from your resume and paste it here" /></Field>
      {state?.message && <FormMessage kind="error">{state.message}</FormMessage>}
      <Button type="submit" disabled={pending}>{pending ? "Reading your resume…" : "Save and analyse"}</Button>
    </form>
  );
}
