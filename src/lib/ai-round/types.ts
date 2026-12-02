/** AI-assisted repo round: pack shapes (shared by the generator output, the server and the client view). v2 contract: docs/AI-ASSISTED-ROUND-v2.md §2. */
export type Stack = "flask" | "node" | "java";
export type PackMeta = {
  slug: string; title: string; stack: Stack; minutes: number;
  visibleTests: number; hiddenTests: number;
  scoring: { visibleWeight: number; hiddenWeight: number; processWeight: number; partialCredit: boolean };
  bugs: { id: string; kind: string; inTicket: boolean }[];
};
/** Per bug: the canonical test ids ("visible::name" / "hidden::name") it breaks. */
export type BugMap = Record<string, { symptom: string; inTicket: boolean; visible: string[]; hidden: string[] }>;
/**
 * Server-only pack data. `candidate` is what the candidate gets (app code, visible tests, README, TICKET); `runner` is
 * the pack's own test runner; `grader` the official-grader copy of it (nonce marker); `hidden` the hidden tests.
 */
export type PackData = {
  meta: PackMeta; candidate: Record<string, string>; runner: Record<string, string>; grader: Record<string, string>;
  hidden: Record<string, string>; map: BugMap; tests: { visible: string[]; hidden: string[] };
  /** Correct source lines the planted bugs replaced (server-only; used to block handed-out fixes in HINT mode). */
  fixes?: string[];
};
/** What the browser receives. */
export type PackView = { slug: string; title: string; stack: Stack; minutes: number; files: Record<string, string>; readme: string; ticket: string; visibleTests: number; hiddenTests: number };
export type AiMode = "off" | "hint" | "full";

export const STACKS: Record<Stack, { label: string; language: "python" | "javascript" | "java"; editable: string; ext: string; runsIn: "browser" | "server"; note: string }> = {
  flask: { label: "Python · Flask", language: "python", editable: "app/", ext: ".py", runsIn: "browser", note: "Flask 3.1 + pytest; visible tests run in your browser." },
  node: { label: "Node.js · Express-shaped", language: "javascript", editable: "src/", ext: ".js", runsIn: "server", note: "Zero-dependency Express-shaped router on Node 22; tests run on the free code judge." },
  java: { label: "Java 17 · Spring-shaped", language: "java", editable: "src/", ext: ".java", runsIn: "server", note: "Plain JDK 17 shaped like Spring (controller → service → repository) — not real Spring Boot; tests run on the free code judge." },
};

/** Canonical test id from a runner/pytest id: "tests/visible/test_visible.py::test_x" → "visible::test_x". */
export function canonicalTestId(id: string): string {
  if (/^(visible|hidden)::/.test(id)) return id;
  const m = /^tests\/(visible|hidden)\/[^:]+::(.+)$/.exec(id);
  return m ? `${m[1]}::${m[2]}` : id;
}
