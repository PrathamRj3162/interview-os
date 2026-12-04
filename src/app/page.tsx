import Link from "next/link";
import Image from "next/image";
import { FileText, Code2, Mic, ShieldCheck, Network, BookOpen, Timer, Bot } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/marketing/site-header";
import { HeroSkyline } from "@/components/marketing/hero-skyline";
import { buttonClasses } from "@/components/ui/button";
import { Sprite } from "@/components/pixel/sprite";
import { Emblem, TIER_COLOR } from "@/components/progress/emblem";
import { TIERS, DIVISIONS, LEVELS_PER_DIVISION, rankForLevel } from "@/lib/progress/xp";
import { getPrefs } from "@/lib/prefs";
import { copy } from "@/lib/copy";

const STEPS = [
  ["Drop your resume", "We find every claim an interviewer will poke at — and score how readable it is, with the maths shown."],
  ["Take a mock round", "Voice or text. The interviewer follows up on what you actually said, not a fixed script."],
  ["Fix what the report found", "Evidence-backed feedback turns into today's tasks. Retake the round and watch the trend."],
];

const FEATURES = [
  { icon: Mic, title: "Mock interviews", body: "Voice or text, nine interviewer styles and ten round types. Every score cites your own words." },
  { icon: Code2, title: "DSA academy", body: "350 problems with hidden tests, 13 pattern guides and a live-coding round that reads your code." },
  { icon: Network, title: "System design lab", body: "24 cases, a whiteboard the interviewer can read, and curveballs halfway through." },
  { icon: BookOpen, title: "CS fundamentals", body: "93 lessons, a SQL lab in your browser, and puzzles that check you can predict the output." },
  { icon: Timer, title: "Online assessments", body: "28 timed presets styled on public candidate reports, with auto-submit and hidden tests." },
  { icon: Bot, title: "AI-assisted round", body: "Fix a broken repo against the clock, with a helper that explains but won't write the fix." },
  { icon: FileText, title: "Resume intelligence", body: "A score with the maths shown, and the questions your claims will attract." },
  { icon: ShieldCheck, title: "Private by default", body: "Your data is yours: private storage, AI only with consent, one-click deletion." },
];

const FAQ = [
  ["Is it actually free?", "Yes. No subscription, no card. AI features run on free provider tiers with a fair daily limit; everything else is unlimited."],
  ["Does it use my voice recordings?", "No audio is stored. Voice mode uses your browser's speech recognition; only the text transcript is saved."],
  ["Are the company questions real?", "No. Company tracks are style practice based on publicly known interview formats — never presented as actual questions asked there."],
  ["Is the score a hiring prediction?", "No. Scores are practice indicators with a published rubric and quoted evidence from your answers."],
  ["Can I delete my data?", "Anytime, from Settings. It removes your account, resumes, interviews and every file."],
];

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const { vibe } = await getPrefs();
  return (
    <>
      <SiteHeader />
      <main>
        {deleted && <p role="status" className="bg-success/10 py-2 text-center text-sm text-success">Your account and all associated data have been deleted.</p>}

        <section className="relative isolate overflow-hidden border-b border-border">
          <HeroSkyline />
          <div className="relative mx-auto flex min-h-[min(44rem,90vh)] max-w-6xl flex-col items-start justify-center px-4 pb-44 pt-16">
            <h1 className="max-w-3xl font-display text-6xl font-normal leading-[0.9] tracking-wide sm:text-8xl">
              Practise the interview <span className="text-primary">before</span> the interview.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-text/90">
              Mock rounds that grill your real projects, reports that show exactly what to fix, and XP for the work you actually put in.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href="/signup" className={buttonClasses("primary", "lg")}><Sprite name="cursor" size={16} className="nudge" />{copy(vibe, "heroCta")}</Link>
              <p className="text-sm text-text/90">Free. No card, no subscription.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="how-h" className="mx-auto max-w-6xl px-4 py-20">
          <h2 id="how-h" className="page-title">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
            {STEPS.map(([t, b], i) => (
              <li key={t} className="relative md:pr-8">
                {i < STEPS.length - 1 && <span aria-hidden className="pixel-bar absolute left-14 right-3 top-5 hidden h-1 bg-border-strong md:block" />}
                <span className="counter grid size-11 place-items-center rounded-[var(--radius-lg)] border-2 border-primary bg-bg text-2xl text-primary">{i + 1}</span>
                <h3 className="section-title mt-4">{t}</h3>
                <p className="mt-2 text-muted">{b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="feat-h" className="border-y border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <h2 id="feat-h" className="page-title">Everything an SDE loop tests</h2>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-lg)] border border-border-strong bg-surface-3 text-accent"><Icon className="size-5" aria-hidden /></span>
                  <div><h3 className="font-medium">{title}</h3><p className="mt-1 text-sm leading-6 text-muted">{body}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="rank-h" className="mx-auto max-w-6xl px-4 py-20">
          <h2 id="rank-h" className="page-title">Climb from Intern to Principal</h2>
          <p className="mt-3 max-w-2xl text-muted">Interviews, solved problems, tasks and streaks earn XP. The formula is public, and it only counts work you really did.</p>
          <ol className="mt-10 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-7">
            {TIERS.map((t, i) => (
              <li key={t.id} className="flex flex-col items-center gap-2 text-center">
                <Emblem rank={rankForLevel(i * DIVISIONS.length * LEVELS_PER_DIVISION)} size={72} />
                <span className="text-sm font-medium" style={{ color: TIER_COLOR[t.id] }}>{t.name}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="preview-h" className="mx-auto max-w-6xl px-4 pb-20">
          <h2 id="preview-h" className="sr-only">Product preview</h2>
          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border-strong bg-surface p-2 shadow-[8px_8px_0_0_rgb(167_139_250/0.22)]">
            <Image src="/preview-dashboard.png" alt="The Interview OS dashboard: today's tasks, recommended next step, practice stats and recent interviews" width={1440} height={900} className="h-auto w-full rounded-[var(--radius-lg)]" sizes="(min-width: 1152px) 1136px, 100vw" />
          </div>
        </section>

        <section aria-labelledby="faq-h" className="mx-auto max-w-3xl px-4 pb-24">
          <h2 id="faq-h" className="page-title">FAQ</h2>
          <div className="mt-6 divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {q}<span aria-hidden className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
