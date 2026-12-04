import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { Button, buttonClasses } from "@/components/ui/button";
import { Tabs } from "@/components/ui/interactive";
import { activateResume } from "@/app/actions/resume";
import { DeleteResumeButton } from "@/components/resume/delete-button";
import { PasteForm } from "@/components/resume/paste-form";
import { UploadForm } from "@/components/resume/upload-form";
import { requireUser } from "@/lib/supabase/server";
import { getPrefs } from "@/lib/prefs";
import { copy } from "@/lib/copy";

export const metadata: Metadata = { title: "Resume intelligence" };

export default async function ResumePage() {
  const { supabase } = await requireUser();
  const { vibe } = await getPrefs();
  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, file_name, created_at, is_active, resume_analyses(overall_score, ai_findings, created_at)")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Resume intelligence</h1>
        <p className="mt-1 text-muted">Find out what an interviewer will ask about every line of your resume — and whether you can defend it.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3"><Tabs label="Add a resume" tabs={[{ label: "Upload a file", content: <UploadForm /> }, { label: "Paste text", content: <PasteForm /> }]} /></div>
        <Card className="lg:col-span-2">
          <h2 className="font-medium">What you get</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>• A transparent readability score — every point explained</li>
            <li>• Skills you list but never demonstrate</li>
            <li>• Missing keywords for your target role</li>
            <li>• With AI: claim-by-claim interview questions, risk flags and bullet rewrites that never invent facts</li>
            <li>• Your claims feed the project deep-dive and mock interviews</li>
          </ul>
        </Card>
      </div>

      <section aria-labelledby="history-h">
        <h2 id="history-h" className="font-medium">Your resumes</h2>
        <p className="mb-3 text-sm text-muted">New interviews and your dashboard use the active one.</p>
        {!resumes?.length ? (
          <Card className="text-center text-sm text-muted">{copy(vibe, "noResumes")}</Card>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {resumes.map((r) => {
              const a = [...(r.resume_analyses ?? [])].sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-2 px-4 py-2 hover:bg-surface-2" data-testid="resume-row">
                  <Link href={`/resume/${r.id}`} className="flex min-w-60 flex-1 items-center gap-4 py-1">
                    <FileText className="size-5 shrink-0 text-muted" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.file_name}</p>
                      <p className="text-xs text-muted">{new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    {r.is_active && <Badge tone="accent">Active</Badge>}
                    {a?.ai_findings && <Badge tone="success">AI analysed</Badge>}
                    {a?.overall_score != null && <span className="font-mono text-sm tabular-nums">{a.overall_score}/100</span>}
                  </Link>
                  <div className="ml-auto flex items-center gap-1">
                    {!r.is_active && <form action={activateResume}><input type="hidden" name="resume_id" value={r.id} /><Button type="submit" variant="secondary" size="sm" aria-label={`Use ${r.file_name}`}>Use this</Button></form>}
                    <a href={`/resume/${r.id}/file`} className={buttonClasses("ghost", "sm")} aria-label={`Download ${r.file_name}`}><Download className="size-4" aria-hidden /></a>
                    <DeleteResumeButton id={r.id} name={r.file_name} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
