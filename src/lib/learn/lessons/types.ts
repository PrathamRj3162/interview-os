import { contentId, type ContentMeta, type ContentStatus } from "@/lib/content/types";

/**
 * CS fundamentals v2 lesson: the concept, a small text diagram, a 30-second interview answer, three likely follow-ups,
 * common traps, and "explain it" prompts whose key points are what an interviewer listens for (graded by quote).
 */
export type ExplainItem = { id: string; q: string; keyPoints: { id: string; point: string }[] };
export type Lesson = {
  slug: string; subject: string; title: string; version?: number; status?: ContentStatus;
  concept: string; diagram: string; answer30: string; followUps: string[]; traps: string[];
  explain: ExplainItem[];
};

export const SUBJECTS = {
  os: "Operating systems", dbms: "DBMS", cn: "Computer networks", oop: "OOP",
  java: "Java", spring: "Spring Boot", javascript: "JavaScript", python: "Python", cpp: "C++", backend: "Backend & web basics",
} as const;
export type SubjectId = keyof typeof SUBJECTS;

/** Compact authoring helper: L(slug, title, concept, diagram, answer30, followUps, traps, [[q, [points…]], …]). */
export function L(subject: SubjectId, slug: string, title: string, concept: string, diagram: string, answer30: string, followUps: string[], traps: string[], explain: [string, string[]][]): Lesson {
  return {
    slug: `${subject}-${slug}`, subject, title, concept, diagram, answer30, followUps, traps,
    explain: explain.map(([q, pts], i) => ({ id: `${subject}-${slug}-${i + 1}`, q, keyPoints: pts.map((p, j) => ({ id: `k${j + 1}`, point: p })) })),
  };
}

export const lessonMeta = (l: Lesson): ContentMeta => ({ id: contentId("lesson", l.slug), version: l.version ?? 1, type: "lesson", tags: [l.subject], status: l.status ?? "draft" });
