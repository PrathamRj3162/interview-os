/** AI-assisted repo round: pack shapes (shared by the generator output, the server and the client view). */
export type PackMeta = {
  slug: string; title: string; stack: "python-flask"; format: string; minutes: number;
  visibleTests: number; hiddenTests: number;
  scoring: { visibleWeight: number; hiddenWeight: number; processWeight: number; partialCredit: boolean };
  bugs: { id: string; kind: string; minutesTarget: number }[];
  gate?: string; traps?: string[];
};
export type BugMap = Record<string, { symptom: string; visible: string[]; hidden: string[] }>;
/** Server-only pack data. `candidate` is what the candidate gets (app, visible tests, README, TICKET). */
export type PackData = { meta: PackMeta; candidate: Record<string, string>; hidden: Record<string, string>; map: BugMap };
/** What the browser receives. */
export type PackView = { slug: string; title: string; minutes: number; files: Record<string, string>; readme: string; ticket: string; visibleTests: number; hiddenTests: number };
export type AiMode = "off" | "hint" | "full";
