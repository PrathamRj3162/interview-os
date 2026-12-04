"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { deleteResume } from "@/app/actions/resume";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";

function Confirm() {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="danger" size="sm" disabled={pending}>{pending ? "Deleting…" : "Delete resume"}</Button>;
}

/** Asks first: deleting a resume also deletes its score and interview questions. */
export function DeleteResumeButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" size="sm" aria-label={`Delete ${name}`} onClick={() => setOpen(true)}><Trash2 className="size-4" aria-hidden /> Delete</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete this resume?">
        <p className="text-sm text-muted"><span className="font-medium text-text">{name}</span>, its score and its interview questions will be deleted for good. Your past mock interviews stay.</p>
        <form action={deleteResume} className="mt-4 flex justify-end gap-2">
          <input type="hidden" name="resume_id" value={id} />
          <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          <Confirm />
        </form>
      </Dialog>
    </>
  );
}
