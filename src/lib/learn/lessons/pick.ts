import type { ExplainItem, Lesson, SubjectId } from "./types";

const LANG_TRACK: Record<string, SubjectId> = { java: "java", javascript: "javascript", python: "python", cpp: "cpp" };

/** Deterministic question pool for a CS fundamentals interview: 2 each from OS/DBMS/CN/OOP + 2 from the language track. */
export function pickFundamentalsItems(seed: string, lessons: Lesson[], language?: string | null): (ExplainItem & { subject: string; lesson: string })[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return (h >>> 0) / 4294967296; };
  const subjects: SubjectId[] = ["os", "dbms", "cn", "oop"];
  const track = language ? LANG_TRACK[language] : undefined;
  if (track) subjects.push(track);
  const out: (ExplainItem & { subject: string; lesson: string })[] = [];
  for (const s of subjects) {
    const pool = lessons.filter((l) => l.subject === s).flatMap((l) => l.explain.map((e) => ({ ...e, subject: s, lesson: l.slug })));
    for (let k = 0; k < 2 && pool.length; k++) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}
