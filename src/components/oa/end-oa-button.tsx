"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";

/** Ends an assessment early (after a confirm): remaining sections are submitted with whatever was saved. */
export function EndOaButton({ action }: { action: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pending}
      data-testid="end-oa"
      onClick={() => {
        if (!window.confirm("End this assessment now? Every remaining section is submitted with the answers saved so far. This can't be undone.")) return;
        start(() => action());
      }}
    >
      {pending ? "Ending…" : "End now"}
    </Button>
  );
}
