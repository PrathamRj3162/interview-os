# Interview OS

A free, resume-aware SDE interview-prep platform. Upload your resume, see which claims an interviewer will grill you on, then take adaptive mock interviews (voice or text). Each interview ends with an evidence-based report, and the weaknesses it finds feed back into your daily tasks.

**Live:** https://interview-os-psi.vercel.app · **User guide (PDF):** [docs/Interview-OS-User-Guide.pdf](docs/Interview-OS-User-Guide.pdf) · **Design system:** [/design](https://interview-os-psi.vercel.app/design)

![Dashboard](docs/screenshots/dashboard.png)

| Resume report | Interview setup |
|---|---|
| ![Resume report](docs/screenshots/resume-report.png) | ![Interview setup](docs/screenshots/interview-setup.png) |

| DSA live-coding round | System design lab |
|---|---|
| ![DSA live-coding round](docs/screenshots/dsa-room.png) | ![System design diagram](docs/screenshots/system-design.png) |

## Features

| Module | Status |
|---|---|
| Accounts, onboarding, preparation profile, settings, data deletion | ✅ |
| **Resume intelligence**: PDF/DOCX upload, a 0–100 score where every point is explained, unsupported-skill and missing-keyword detection | ✅ |
| AI resume claims: questions for every claim, risk flags, bullet rewrites (quotes are verified against your resume word for word) | ✅ |
| **Mock interviews**: 9 personas × 10 round types × 5 difficulties, mock vs practice (hints), code panel; a hard time limit (2-minute grace, then the room closes itself and the server refuses new turns) | ✅ |
| **Live feel**: streamed interviewer replies (speech starts at the first sentence), a 15 s live AI budget, Mumbai region next to the database, proactive check-ins in DSA rounds (never hints in mock mode), a 3-sentence spoken summary the moment you end with the full report built in the background | ✅ |
| **Voice**: Silero VAD (on-device, energy fallback, noisy-room mode) with a cancellable auto-send, barge-in, sentence-streamed speech, on-device natural voice (Kokoro-82M), speech-to-text in the browser, on the device (Whisper via transformers.js) or via Groq when a key is set, per-stage latency, mic check page; text fallback | ✅ |
| **Reports (v2)**: anchored 1–4 rubric, timestamped quotes checked against your transcript, judge-backed correctness for coding, a rule-based verdict (No Hire → Strong Hire) shown step by step, the one thing to fix, 3 drills, measured metrics (reply time, talk share, coding timeline), annotated final code, per-question feedback | ✅ |
| Dashboard: today's tasks from report drills, data-driven next step | ✅ |
| **DSA live-coding round**: problem \| editor \| interviewer, CodeMirror 6 (Python/JS/C++/Java), 350 problems (incl. 40 OA-style story problems and 104 follow-up variants, incl. linked lists, trees, tries, union-find, heaps, bit tricks, DP variants) with hidden tests and timed worst-case stress tests, Run in the browser (Pyodide/JS) or on Judge0, Submit on Judge0, code-aware interviewer with a phase machine, graded hints | ✅ |
| Retro game design system (pixel titles, player card, calm reading surfaces): themes (Neon / High contrast), Gen-Z / Professional copy toggle, focus mode, keyboard shortcuts | ✅ |
| **Progress & XP**: XP from interviews, solves, tasks and streaks (published formula), levels, 7 tiers × 3 divisions, decay with a tier floor, 18 dated achievements, personal bests, weekly recap, 30-day XP chart, mistake notebook | ✅ |
| **Company styles**: 25 companies (big tech, Indian product, fintech, enterprise, services) — commonly reported loop, focus areas, DSA topics and behavioural themes, labelled "style practice — not actual company questions"; shapes the interviewer and DSA problem choice | ✅ |
| **Interviewers**: 9 original characters with generated avatars and tiers (Warm-up, Standard, Tough, Bar raiser) | ✅ |
| **Next steps**: suggested difficulty from your recent verdicts; Retry / Next harder / Different round; emoji rating; paste detection flagged in reports | ✅ |
| **Notifications** (in-app bell: reports, tasks due, streak at risk, decay, achievements) and an **opt-in public profile** (`/u/handle`, noindex, server-verified stats) | ✅ |
| Resume checks include bullet length (5–30 words) and dates (one format, valid ranges, newest first, Expected for future) | ✅ |
| **Report debrief**: per-competency scorecard (signal, concern, next-level bar), confidence, level estimate, advance yes/no, what the round couldn't measure; a down-only audit pass; anti-fluff linter; complexity check from code; references only from verified content; validated drills; honest trends; feedback accuracy and real outcome logging; a 40-case calibration set (`npm run eval:reports`) | ✅ |
| **AI-assisted coding round**: a repo bug-fix round in Python Flask, Node.js or Java 17 (ticket, failing tests, hidden edge-case tests; every pack proven by a CI gate) — Flask tests run in the browser (Pyodide), Node/Java on Judge0, and the official grade runs on Judge0 with a nonce-protected runner; AI-ON (hint-only assistant, policy enforced in code) or AI-OFF; rule-based process score; DSA with a deliberately fallible copilot; an AI-use behavioural round; AI-ON/AI-OFF on every round | ✅ |
| **DSA formats**: two-problem rounds with a server-timed split, debugging rounds with planted bugs (fixes judged by tests, explanations by verified quotes), write-the-tests rounds scored by bugs caught; 104 follow-up variants; pattern + prerequisite tags and a 12-week path | ✅ |
| **Behavioural and loops**: STAR story bank mapped to Leadership Principles, Googleyness themes and company values (verified quotes), coverage gaps, 2-minute retell drill; bar-raiser, hiring-manager and values rounds; a loop simulator for 40 company presets with elimination and one debrief decision computed in code | ✅ |
| **Online assessments**: exam mode with server-side section timers and auto-submit, no AI, no paste, tab-switch counter (visible only to you), hidden-test partial scoring; 28 presets — 20 product companies (Google, Microsoft, Atlassian, Adobe, Samsung R&D, Visa, PhonePe, Meesho …), 5 banks and trading firms, an NQT-style sectional mock and more, each an approximate pattern from public candidate reports ([sources](docs/OA-PATTERNS.md)); abandoned attempts auto-submit on the server and can be ended early; 29 aptitude templates with worked solutions; 60 work-style scenarios; section-wise results, trend and weak topics into the planner | ✅ |
| **DSA academy**: 350 problems with filters and solved status, 13 original pattern guides (when to use, template, pitfalls), one-click practice | ✅ |
| **CS fundamentals v2**: 93 lessons (OS, DBMS, networks, OOP, Java, Spring, JS, Python, C++, backend) with 30-second answers; 150 explain-it prompts graded on quoted key points; a 100-question SQL lab running Postgres in the browser; 100 verified predict-the-output puzzles; 250 MCQs; a fundamentals interview scored on key points | ✅ |
| **CS fundamentals (v1)**: 100 original questions (OS, DBMS, networks, OOP) graded on the server with options in random order, explanations, accuracy per topic; misses become flashcards | ✅ |
| **Revision**: SM-2 spaced-repetition flashcards from quiz misses, interview reports or your own | ✅ |
| **Study planner**: a week planned from your measured gaps within your daily time, with the reason for each task; add/complete/delete tasks | ✅ |
| **System design lab v2**: 24 cases (20 HLD + 4 LLD) with SDE-1/SDE-2 variants, must-cover checklists, curveballs, common mistakes and reference diagrams (unlocked after you attempt the case); 25 building-block primers; an estimation trainer; a 15-minute design fundamentals drill | ✅ |
| **System design round v2**: an Excalidraw whiteboard the interviewer reads, time-boxed phases with a scheduled curveball, level-calibrated rubric (SDE-1 / SDE-2+), checklist coverage from verified evidence and rule-based red flags in the report | ✅ |
| **Machine coding round**: 90-minute multi-file build (Java/Python/JS/C++) with hidden tests, a new requirement revealed by the server at minute 60, a frozen-code review, and completeness/extensibility measured from tests and the diff; 15 original problems | ✅ |
| **LLD lab**: SOLID before/after, 10 patterns, Java concurrency, 25 LLD cases (12 also buildable as machine coding) | ✅ |
| **Content review tools**: all content is live for everyone; admins can pull an item on `/review`, and users can report problems (3 established reporters hide an item until resolved) | ✅ |
| **Project deep-dive**: add projects, analyse a public GitHub repo (metadata, README, manifests) into likely questions; practise a focused deep dive | ✅ |

## Tech stack

- **Next.js 16** (App Router, Server Actions, `proxy.ts`), React 19, TypeScript (strict), Tailwind CSS 4
- **Supabase**: Postgres with Row Level Security on every table, Auth, private Storage
- **AI**: provider-agnostic adapter over OpenAI-compatible APIs. Fallback chain: Gemini (free tier) → Groq → OpenRouter `:free` models → Ollama. It never routes to a paid model.
- **Code execution**: Pyodide + Web Workers in the browser; [Judge0](https://judge0.com) (public CE by default, self-hostable) on the server
- **Voice**: Web Speech API, Silero VAD (`@ricky0123/vad-web`) with an energy-VAD fallback, Kokoro-82M TTS and Whisper STT on the device (transformers.js), optional Whisper via Groq
- **zod** validation on every action/route and on every AI response
- **Vitest** unit tests, **Playwright** end-to-end tests on a deterministic mock AI (no quota used), GitHub Actions CI, gitleaks secret scan
- Hosted on **Vercel** (Hobby, `bom1`) next to Supabase (`ap-south-1`); enforced nonce-based CSP; a GitHub Action keeps the free database awake

## Repository layout

```
src/
  proxy.ts                  session refresh + route guard
  app/(auth)/               login, signup, password reset
  app/(app)/                authenticated app: dashboard, resume, interview, dsa, fundamentals, revision,
                            planner, system-design, projects, companies, progress, mic-check, settings
  app/u/[handle]/           opt-in public profile (security-definer RPC)
  app/api/                  health, interview turn (SSE)/run/events/summary/complete, voice STT, notifications, CSP reports
  app/actions/              server actions (zod-validated)
  components/               UI primitives, shell (nav, bell), resume, interview (room, avatars), dsa, voice, progress, learn
  lib/ai/                   provider chain, JSON/injection guards, per-user quota
  lib/resume/               PDF/DOCX extraction, deterministic resume rules (incl. bullet length, dates)
  lib/interview/            prompts, anchored rubric, verdict, metrics, suggestions, company styles
  lib/progress/             XP, levels, tiers, achievements, bests
  lib/voice/                VAD, sentence chunking for TTS
  lib/learn/                fundamentals bank, SM-2, weekly planner, design cases
  lib/projects/             GitHub repo snapshot and analysis
  lib/interview/            personas, rubrics, interviewer engine, evaluator, transcript analysis
  lib/services/             AI resume analysis
  lib/dsa/                  problem bank, harnesses, graders, Judge0 + browser runners, phase machine
supabase/migrations/        schema, RLS, storage policies (apply in order)
tests/                      Vitest unit tests
e2e/                        Playwright tests (+ a real-PDF generator)
docs/                       architecture, database, API, security, testing, deployment
```

## Run locally

Requirements: Node 20+ and a free Supabase project. You also need at least one free AI key, from Gemini, Groq or OpenRouter.

```bash
npm install
cp .env.example .env.local        # fill in your own values
# Apply supabase/migrations/*.sql in order (Supabase SQL editor or `supabase db push`)
npm run dev                       # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Vitest unit tests |
| `npm run typecheck` / `lint` | `tsc --noEmit` / ESLint |
| `npm run test:e2e` | Playwright against a local production build with mock AI (`AI_MOCK=1`); uses your `.env.local` Supabase |

Deployment details: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Principles

- **No fabricated numbers.** Metrics stay empty until you have real attempts. AI-cited evidence is verified against your own text, and evidence that doesn't match is discarded.
- **AI is optional.** Resume rules, saved reports and progress all work when AI providers are down. Failures show an honest message and never a fake answer.
- **Privacy.** Resumes are stored privately, and AI processing only happens after you give consent. No audio is stored. You can delete your account and all your data.

## Docs

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Security](docs/SECURITY.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md) · [Changelog](docs/CHANGELOG.md) · [Roadmap](docs/TODO.md)
