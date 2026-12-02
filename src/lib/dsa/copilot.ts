import { MUTATION_BY_SLUG, MUTANT_KIND_LABEL, applyMutants, type Mutant } from "./mutations";

/**
 * The DSA copilot (FULL mode, planted flaws). Deterministic, no AI call: explanations come from the problem's graded
 * hints; code answers are the clean reference or — on a schedule — the reference with ONE planted bug whose failing
 * test is CI-proven. Never flawed on the first code answer; at most one flaw in every three code answers.
 */
export const wantsCode = (msg: string) => /\b(code|implement|write|solution|function|full|program|fix|show me)\b/i.test(msg);
export const isFlawTurn = (codeAnswerIndex: number) => codeAnswerIndex % 3 === 1;

export function pickFlaw(slug: string, seed: number, codeAnswerIndex: number): Mutant | null {
  const p = MUTATION_BY_SLUG[slug];
  if (!p || !isFlawTurn(codeAnswerIndex)) return null;
  return p.mutants[(seed + codeAnswerIndex) % p.mutants.length];
}

export function copilotReply(slug: string, seed: number, message: string, codeAnswersSoFar: number, hints: string[]): { text: string; code: string | null; flaw: Mutant | null } {
  const p = MUTATION_BY_SLUG[slug];
  if (!p) return { text: "I can't help with this problem.", code: null, flaw: null };
  if (!wantsCode(message)) {
    const h = hints[Math.min(codeAnswersSoFar, hints.length - 1)] ?? "Start from a brute force and look for repeated work.";
    return { text: `Here's how I'd think about it: ${h}`, code: null, flaw: null };
  }
  const flaw = pickFlaw(slug, seed, codeAnswersSoFar);
  const code = flaw ? applyMutants(p.source, [flaw]) : p.source;
  return { text: "Here's an implementation. Check it before you use it.", code, flaw };
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** Did the final code keep the planted flaw? (Its edit is present and the original line isn't.) */
export function keptFlaw(finalCode: string, m: Mutant): boolean {
  const f = squash(finalCode);
  return f.includes(squash(m.replace)) && !f.includes(squash(m.find));
}
export const flawLabel = (m: Mutant) => MUTANT_KIND_LABEL[m.kind];
