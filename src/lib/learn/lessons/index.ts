import { OS_LESSONS } from "./os";
import { DBMS_LESSONS } from "./dbms";
import { JAVA_LESSONS } from "./java";
import { CN_LESSONS } from "./cn";
import { OOP_LESSONS } from "./oop";
import { JS_LESSONS, PY_LESSONS, CPP_LESSONS, SPRING_LESSONS, BACKEND_LESSONS } from "./tracks";
import type { Lesson } from "./types";
import { EXTRA_EXPLAIN } from "./extra-explain";

export * from "./types";

/** All CS fundamentals v2 lessons (each also carries its "explain it" items). */
const BASE: Lesson[] = [...OS_LESSONS, ...DBMS_LESSONS, ...CN_LESSONS, ...OOP_LESSONS, ...JAVA_LESSONS, ...SPRING_LESSONS, ...JS_LESSONS, ...PY_LESSONS, ...CPP_LESSONS, ...BACKEND_LESSONS];
/** Lessons with their extra "explain it" prompts merged in (ids continue the lesson's numbering). */
export const LESSONS: Lesson[] = BASE.map((l) => {
  const extra = EXTRA_EXPLAIN[l.slug] ?? [];
  return extra.length ? { ...l, explain: [...l.explain, ...extra.map(([q, pts], i) => ({ id: `${l.slug}-${l.explain.length + i + 1}`, q, keyPoints: pts.map((p, j) => ({ id: `k${j + 1}`, point: p })) }))] } : l;
});
export const LESSON_BY_SLUG: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.slug, l]));
export const EXPLAIN_BY_ID = Object.fromEntries(LESSONS.flatMap((l) => l.explain.map((e) => [e.id, { ...e, lesson: l.slug, subject: l.subject }])));
