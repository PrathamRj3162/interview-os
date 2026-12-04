"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile-data";
import { extractResumeText, normalizeText, ResumeFileError, MAX_RESUME_BYTES, PDF_MIME, DOCX_MIME } from "@/lib/resume/extract";
import { analyzeResume } from "@/lib/resume/rules";
import { analyzeResumeWithAI } from "@/lib/services/resume-ai";
import { AIUnavailableError } from "@/lib/ai";
import { assertQuota, recordUsage, QuotaExceededError } from "@/lib/ai/quota";
import type { ActionState } from "./types";

type NewResume = { id: string; file_path: string; file_name: string; mime_type: string; size_bytes: number; raw_text: string };

/** Saves a resume, makes it the active one and runs the rule checks. Returns false if it couldn't be saved. */
async function saveResume({ supabase, user }: Awaited<ReturnType<typeof requireUser>>, r: NewResume): Promise<boolean> {
  const profile = await getProfile(supabase, user.id);
  const rules = analyzeResume(r.raw_text, profile?.target_role ?? null);
  const ins = await supabase.from("resumes").insert({ ...r, user_id: user.id, is_active: true });
  if (ins.error) return false;
  await supabase.from("resumes").update({ is_active: false }).eq("user_id", user.id).neq("id", r.id);
  await supabase.from("resume_analyses").insert({ resume_id: r.id, user_id: user.id, rule_scores: rules, overall_score: rules.score });
  revalidatePath("/resume");
  revalidatePath("/dashboard");
  return true;
}

export async function uploadResume(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser();
  const { supabase, user } = session;
  const file = fd.get("resume");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose a PDF or DOCX file to upload." };
  if (file.size > MAX_RESUME_BYTES) return { message: "The file is larger than 5 MB." };

  const buf = new Uint8Array(await file.arrayBuffer());
  let extracted;
  try {
    extracted = await extractResumeText(buf);
  } catch (e) {
    return { message: e instanceof ResumeFileError ? e.message : "We couldn't process that file." };
  }

  const id = crypto.randomUUID();
  const path = `${user.id}/${id}.${extracted.kind}`;
  const mime = extracted.kind === "pdf" ? PDF_MIME : DOCX_MIME;
  const up = await supabase.storage.from("resumes").upload(path, buf, { contentType: mime, upsert: false });
  if (up.error) return { message: "Upload failed. Please try again." };

  const saved = await saveResume(session, { id, file_path: path, file_name: safeFileName(file.name) || `resume.${extracted.kind}`, mime_type: mime, size_bytes: buf.byteLength, raw_text: extracted.text });
  if (!saved) {
    await supabase.storage.from("resumes").remove([path]);
    return { message: "Could not save the resume. Please try again." };
  }
  redirect(`/resume/${id}`);
}

const safeFileName = (name: string) => name.replace(/[^\w.\- ()]/g, "_").trim().slice(0, 120);

/** A resume pasted as text: no stored file (file_path is empty), so "Download" returns the text. */
export async function pasteResume(_: ActionState, fd: FormData): Promise<ActionState> {
  const session = await requireUser();
  const text = normalizeText(String(fd.get("text") ?? "")).slice(0, 60_000);
  if (text.replace(/\s/g, "").length < 200) return { message: "Paste your whole resume. That's too short to analyse." };
  const id = crypto.randomUUID();
  const saved = await saveResume(session, { id, file_path: "", file_name: safeFileName(String(fd.get("name") ?? "")) || "Pasted resume", mime_type: "text/plain", size_bytes: new TextEncoder().encode(text).byteLength, raw_text: text });
  if (!saved) return { message: "Could not save the resume. Please try again." };
  redirect(`/resume/${id}`);
}

/** Makes one resume the active one (used by the dashboard and new interviews). */
export async function activateResume(fd: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(fd.get("resume_id") ?? "");
  const { data } = await supabase.from("resumes").update({ is_active: true }).eq("id", id).eq("user_id", user.id).select("id");
  if (data?.length) await supabase.from("resumes").update({ is_active: false }).eq("user_id", user.id).neq("id", id);
  revalidatePath("/resume");
  revalidatePath("/dashboard");
}

export async function runAiResumeAnalysis(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const resumeId = String(fd.get("resume_id") ?? "");
  const profile = await getProfile(supabase, user.id);

  // Consent can be given inline; it's stored on the profile and revocable in Settings.
  if (!profile?.ai_resume_consent) {
    if (fd.get("consent") !== "on") return { message: "Please confirm you agree to send your resume text to the AI provider." };
    await supabase.from("profiles").update({ ai_resume_consent: true }).eq("id", user.id);
  }

  const { data: resume } = await supabase.from("resumes").select("id, raw_text").eq("id", resumeId).maybeSingle();
  if (!resume?.raw_text) return { message: "Resume not found." };

  try {
    await assertQuota(supabase, user.id);
    const ai = await analyzeResumeWithAI(resume.raw_text, profile?.target_role ?? null, profile?.experience_level ?? null);
    await recordUsage(supabase, user.id, "resume_analysis", ai.provider, ai.model);

    const { data: latest } = await supabase.from("resume_analyses").select("id")
      .eq("resume_id", resumeId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    await supabase.from("resume_analyses").update({
      ai_findings: { ...ai.result, dropped: ai.dropped }, provider: ai.provider, model: ai.model,
    }).eq("id", latest!.id);
    await supabase.from("resumes").update({ parsed: ai.result.profile }).eq("id", resumeId);

    // Replace claim set for this resume
    await supabase.from("resume_claims").delete().eq("resume_id", resumeId);
    if (ai.result.claims.length) {
      await supabase.from("resume_claims").insert(ai.result.claims.map((c) => ({
        resume_id: resumeId, user_id: user.id, claim: c.claim, section: c.section, risk: c.risk,
        questions: { concern: c.concern, items: c.questions },
      })));
    }
    // Seed project records from the resume (skips ones already created by name)
    const { data: existing } = await supabase.from("projects").select("title").eq("user_id", user.id);
    const have = new Set((existing ?? []).map((p) => p.title.toLowerCase()));
    const newProjects = ai.result.profile.projects.filter((p) => !have.has(p.name.toLowerCase()));
    if (newProjects.length) {
      await supabase.from("projects").insert(newProjects.map((p) => ({
        user_id: user.id, resume_id: resumeId, title: p.name.slice(0, 200),
        description: [p.summary, ...p.bullets].filter(Boolean).join("\n"), technologies: p.technologies,
      })));
    }
  } catch (e) {
    if (e instanceof QuotaExceededError || e instanceof AIUnavailableError) return { message: e.message };
    console.error("[resume-ai] failed:", e instanceof Error ? e.message : e);
    return { message: "The AI analysis didn't complete (the provider returned an unusable response). Please try again." };
  }

  revalidatePath(`/resume/${resumeId}`);
  return { ok: true, message: "AI analysis complete." };
}

export async function deleteResume(fd: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(fd.get("resume_id") ?? "");
  const { data: r } = await supabase.from("resumes").select("file_path, is_active").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (r) {
    if (r.file_path) await supabase.storage.from("resumes").remove([r.file_path]);
    await supabase.from("resumes").delete().eq("id", id).eq("user_id", user.id);
    // Deleting the active resume makes the newest remaining one active.
    if (r.is_active) {
      const { data: next } = await supabase.from("resumes").select("id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (next) await supabase.from("resumes").update({ is_active: true }).eq("id", next.id);
    }
  }
  revalidatePath("/resume");
  revalidatePath("/dashboard");
  redirect("/resume");
}
