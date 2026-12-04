"use client";

import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { createInterview } from "@/app/actions/interview";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Select } from "@/components/ui/form";
import { MC_DURATIONS } from "@/lib/mc/meta";
import { PERSONAS, KINDS, DIFFICULTIES, DURATIONS, CHARACTERS, TIERS, type KindId, type PersonaId, type Difficulty, type TierId } from "@/lib/interview/config";
import { InterviewerAvatar } from "./avatar";

const TIER_TONE: Record<TierId, string> = { warmup: "bg-success/15 text-success", standard: "bg-info/15 text-info", tough: "bg-warning/15 text-warning", bar_raiser: "bg-primary/15 text-primary" };
import { LANGUAGES, COMPANIES } from "@/lib/validation/profile";
import { cn } from "@/lib/utils";
import { PROBLEMS } from "@/lib/dsa/bank";
import { warmPython } from "@/lib/dsa/browser-runner";

const STEPS = ["Round", "Interviewer", "Details"] as const;
const option = "cursor-pointer rounded-[var(--radius-md)] border px-4 py-3 text-sm transition-colors duration-[var(--duration-fast)] has-[:focus-visible]:shadow-[var(--focus-glow)]";
const on = "border-accent bg-accent-soft";
const off = "border-border bg-surface hover:border-border-strong hover:bg-surface-2";

export function SetupForm({ defaults, resumes, suggestions, mcProblems }: {
  mcProblems?: { slug: string; title: string; level: string }[];
  defaults: { mcProblem?: string | null; kind: KindId; mode?: "mock" | "practice"; topic?: string | null; designCase?: string | null; projectId?: string | null; problem?: string | null; persona?: PersonaId | null; language: string | null; company: string | null; resumeId: string | null; difficulty?: Difficulty };
  resumes: { id: string; file_name: string; analysed: boolean }[];
  /** Suggested difficulty per round, from recent verdicts. */
  suggestions?: Partial<Record<KindId, { difficulty: Difficulty; reason: string }>>;
}) {
  const [state, action, pending] = useActionState(createInterview, null);
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<KindId>(defaults.kind);
  const [persona, setPersona] = useState<PersonaId>(defaults.persona ?? KINDS[defaults.kind].defaultPersona);
  const [difficulty, setDifficulty] = useState<Difficulty>(defaults.difficulty ?? suggestions?.[defaults.kind]?.difficulty ?? "medium");
  const [touchedDifficulty, setTouchedDifficulty] = useState(Boolean(defaults.difficulty));
  const suggestion = suggestions?.[kind];
  // Follow the suggestion when the round changes, until the candidate picks a difficulty themselves.
  useEffect(() => { if (!touchedDifficulty && suggestion) setDifficulty(suggestion.difficulty); }, [kind, touchedDifficulty, suggestion]); // eslint-disable-line react-hooks/set-state-in-effect -- derived default
  const [mode, setMode] = useState<"mock" | "practice">(defaults.mode ?? "mock");
  const [input, setInput] = useState<"text" | "voice">("voice");
  const [duration, setDuration] = useState("20");
  const [resumeId, setResumeId] = useState(defaults.resumeId ?? "none");
  const [language, setLanguage] = useState(defaults.language ?? "none");
  const [company, setCompany] = useState(defaults.company ?? "none");
  const [problem, setProblem] = useState(defaults.problem ?? "none");
  const isDsa = kind === "dsa";
  const isMc = kind === "machine_coding";
  const [mcProblem, setMcProblem] = useState(defaults.mcProblem ?? "none");
  const durationOptions: readonly number[] = isMc ? MC_DURATIONS : DURATIONS;
  const effectiveDuration = durationOptions.includes(Number(duration)) ? duration : String(isMc ? 110 : 20);
  // DSA round in Python: start downloading the in-browser Python runtime now, so the first Run in the room is instant.
  useEffect(() => { if (isDsa && (language === "python" || (language === "none" && defaults.language === "python"))) warmPython(); }, [isDsa, language, defaults.language]);

  return (
    <form action={action} className="space-y-6">
      {defaults.topic && <input type="hidden" name="topic" value={defaults.topic} />}
      {defaults.designCase && <input type="hidden" name="design_case" value={defaults.designCase} />}
      {defaults.projectId && <input type="hidden" name="project_id" value={defaults.projectId} />}
      {defaults.topic && <p className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-sm">Focus: <span className="font-medium">{defaults.topic}</span></p>}
      {/* Stepper */}
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm sm:gap-x-2" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <button
              type="button" onClick={() => setStep(i)} aria-current={step === i ? "step" : undefined}
              className={cn("flex items-center gap-2 rounded-full px-3 py-1 transition-colors", step === i ? "bg-accent-soft font-medium text-text" : "text-muted hover:text-text")}
            >
              <span className={cn("grid size-5 place-items-center rounded-full text-[11px] font-semibold", i < step ? "bg-success text-bg" : step === i ? "bg-accent text-accent-fg" : "bg-surface-3")}>
                {i < step ? <Check className="size-3" aria-hidden /> : i + 1}
              </span>
              {s}
            </button>
            {i < STEPS.length - 1 && <span aria-hidden className="hidden h-px w-6 bg-border sm:block" />}
          </li>
        ))}
      </ol>

      {/* All inputs live in one form; hidden steps keep their values. */}
      <fieldset hidden={step !== 0}>
        <legend className="sr-only">Round</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(KINDS) as KindId[]).map((k) => (
            <label key={k} className={cn(option, kind === k ? on : off)}>
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => { setKind(k); setPersona(KINDS[k].defaultPersona); }} className="sr-only" />
              <span className="font-medium">{KINDS[k].name}</span>
              {KINDS[k].coding && <span className="mt-0.5 block text-xs text-muted">Includes a code editor</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <div hidden={step !== 1} className="space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Interviewer</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(PERSONAS) as PersonaId[]).map((id) => (
              <label key={id} className={cn(option, persona === id ? on : off)}>
                <input type="radio" name="persona" value={id} checked={persona === id} onChange={() => setPersona(id)} className="sr-only" />
                <span className="flex items-start gap-3">
                  <InterviewerAvatar persona={id} size={40} />
                  <span className="min-w-0">
                    <span className="block font-medium">{CHARACTERS[id].first} · {PERSONAS[id].name}{KINDS[kind].defaultPersona === id && <span className="ml-1.5 text-xs font-normal text-accent">suggested</span>}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted"><span className={cn("rounded px-1.5 py-px font-medium", TIER_TONE[CHARACTERS[id].tier])} title={TIERS[CHARACTERS[id].tier].desc}>{TIERS[CHARACTERS[id].tier].label}</span>{PERSONAS[id].blurb}</span>
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Difficulty" htmlFor="difficulty" hint={suggestion ? `Suggested: ${suggestion.difficulty}. ${suggestion.reason}` : undefined}>
            <Select id="difficulty" name="difficulty" value={difficulty} onChange={(e) => { setDifficulty(e.target.value as Difficulty); setTouchedDifficulty(true); }}>
              {Object.entries(DIFFICULTIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Mode</legend>
            <div className="grid grid-cols-2 gap-2">
              {([["mock", "Mock", "No hints"], ["practice", "Practice", "Hints on request"]] as const).map(([v, t, d]) => (
                <label key={v} className={cn(option, "py-2", mode === v ? on : off)}>
                  <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="sr-only" />
                  <span className="font-medium">{t}</span><span className="block text-xs text-muted">{d}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <div hidden={step !== 2} className="grid gap-6 lg:grid-cols-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
          <Field label="Duration" htmlFor="duration_min">
            <Select id="duration_min" name="duration_min" value={effectiveDuration} onChange={(e) => setDuration(e.target.value)}>
              {durationOptions.map((d) => <option key={d} value={d}>{isMc ? (d === 110 ? "110 minutes (90 build + 20 review)" : "60 minutes (48 build + 12 review)") : `${d} minutes`}</option>)}
            </Select>
          </Field>
          <Field label="Answer by" htmlFor="input_mode" hint={input === "voice" ? "Pause detection sends your answer when you stop talking (cancellable). Test your setup first in the mic check (opens in a new tab)." : undefined}>
            <Select id="input_mode" name="input_mode" value={input} onChange={(e) => setInput(e.target.value as "text" | "voice")}>
              <option value="voice">Voice</option>
              <option value="text">Typing</option>
            </Select>
          </Field>
          {input === "voice" && <p className="-mt-2 text-xs"><a href="/mic-check" target="_blank" rel="noopener" className="text-accent underline">Open the mic check</a></p>}
          <Field label="Resume context" htmlFor="resume_id" hint={resumes.length ? "Claims from this resume steer the questions." : "Upload a resume for resume-aware questions."}>
            <Select id="resume_id" name="resume_id" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
              <option value="none">Don&apos;t use a resume</option>
              {resumes.map((r) => <option key={r.id} value={r.id}>{r.file_name}{r.analysed ? "" : " (no AI analysis yet)"}</option>)}
            </Select>
          </Field>
          <Field label="Programming language" htmlFor="language">
            <Select id="language" name="language" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="none">{isDsa || isMc ? "My profile's language" : "Not relevant"}</option>
              {Object.entries(LANGUAGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          {isDsa && (
            <Field label="Problem" htmlFor="problem_slug" hint="Pick one, or get a random problem you haven't solved yet at this difficulty.">
              <Select id="problem_slug" name="problem_slug" value={problem} onChange={(e) => setProblem(e.target.value)}>
                <option value="none">Pick one for me</option>
                {(["easy", "medium", "hard"] as const).map((d) => (
                  <optgroup key={d} label={d[0].toUpperCase() + d.slice(1)}>
                    {PROBLEMS.filter((p) => p.difficulty === d).map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
                  </optgroup>
                ))}
              </Select>
            </Field>
          )}
          {isMc && (
            <Field label="Problem" htmlFor="mc_problem" hint="A command-line app you build in your language; a new requirement appears two-thirds of the way through.">
              <Select id="mc_problem" name="mc_problem" value={mcProblem} onChange={(e) => setMcProblem(e.target.value)}>
                <option value="none">Pick one for me</option>
                {(mcProblems ?? []).map((p) => <option key={p.slug} value={p.slug}>{p.title} ({p.level})</option>)}
              </Select>
            </Field>
          )}
          <Field label="Target company" htmlFor="company" hint="Style practice only — never presented as real questions.">
            <Select id="company" name="company" value={company} onChange={(e) => setCompany(e.target.value)}>
              <option value="none">General</option>
              {COMPANIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
        </div>
        <aside aria-label="Summary" className="rounded-[var(--radius-lg)] border border-border bg-surface p-5 lg:col-span-2">
          <h2 className="font-medium">Summary</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ["Round", KINDS[kind].name], ["Interviewer", `${CHARACTERS[persona].first} · ${PERSONAS[persona].name} (${TIERS[CHARACTERS[persona].tier].label})`], ["Difficulty", difficulty], ["Mode", mode === "mock" ? "Mock (no hints)" : "Practice (hints)"],
              ["Duration", `${effectiveDuration} min`], ["Answer by", input === "voice" ? "Voice" : "Typing"],
              ["Resume", resumes.find((r) => r.id === resumeId)?.file_name ?? "Not used"], ["Company style", company === "none" ? "General" : company],
              ...(isDsa ? [["Problem", PROBLEMS.find((p) => p.slug === problem)?.title ?? "Random"]] : []),
              ...(isMc ? [["Problem", mcProblems?.find((p) => p.slug === mcProblem)?.title ?? "Random"]] : []),
            ].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="truncate text-right capitalize">{v}</dd></div>)}
          </dl>
        </aside>
      </div>

      {state?.message && <FormMessage kind="error">{state.message}</FormMessage>}
      <div className="flex items-center justify-between border-t border-border pt-5">
        <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><ArrowLeft className="size-4" aria-hidden /> Back</Button>
        {step < STEPS.length - 1 ? (
          // Distinct keys: otherwise React reuses this DOM node, flips it to type="submit" mid-click,
          // and clicking "Next" on the last step would submit the form without showing the summary.
          <Button key="next" type="button" variant="secondary" onClick={() => setStep((s) => s + 1)}>Next <ArrowRight className="size-4" aria-hidden /></Button>
        ) : (
          <Button key="submit" type="submit" size="lg" disabled={pending}>{pending ? "Starting…" : "Start interview"}</Button>
        )}
      </div>
    </form>
  );
}
