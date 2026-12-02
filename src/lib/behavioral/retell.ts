import type { KeyPoint } from "@/lib/learn/keypoints";
import type { StoryLike } from "./themes";

/** The 2-minute retell drill: key points come from the user's own story; facts are computed in code. */
export const RETELL_SECONDS = 120;

export function retellKeyPoints(s: StoryLike): KeyPoint[] {
  const cut = (x: string) => x.replace(/\s+/g, " ").trim().slice(0, 160);
  return [
    { id: "k1", point: `Situation — ${cut(s.situation)}` },
    { id: "k2", point: `Task — ${cut(s.task)}` },
    { id: "k3", point: `Your actions — ${cut(s.action)}` },
    { id: "k4", point: `Result — ${cut(s.result)}` },
  ].filter((k) => k.point.split("— ")[1]);
}

const NUM = /\d[\d,.]*\s*(?:%|x|k|ms|s|hrs?|hours?|days?|weeks?|users?|lakh|crore|cr)?/gi;
const numbersIn = (t: string) => [...new Set((t.match(NUM) ?? []).map((n) => n.replace(/[,\s]/g, "").toLowerCase()))];

export type RetellFacts = { seconds: number; overTime: boolean; words: number; wpm: number; numbersInStory: string[]; numbersRecalled: string[]; iCount: number; weCount: number };

export function retellFacts(s: StoryLike, retell: string, seconds: number): RetellFacts {
  const words = retell.trim() ? retell.trim().split(/\s+/).length : 0;
  const story = numbersIn(`${s.result} ${s.metrics} ${s.action}`);
  const said = new Set(numbersIn(retell));
  const lower = ` ${retell.toLowerCase().replace(/[^a-z'\s]/g, " ")} `;
  const count = (re: RegExp) => (lower.match(re) ?? []).length;
  const secs = Math.max(1, Math.round(seconds));
  return {
    seconds: secs, overTime: secs > RETELL_SECONDS, words, wpm: Math.round((words / secs) * 60),
    numbersInStory: story, numbersRecalled: story.filter((n) => said.has(n)),
    iCount: count(/\s(i|i'm|i've|i'd|my|me)\s/g), weCount: count(/\s(we|we're|we've|our|us)\s/g),
  };
}
