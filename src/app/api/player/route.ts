import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { loadProgress } from "@/lib/progress/server";

/** Rank, level, XP and streak for the player card in the app shell. */
export async function GET() {
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { progress: p } = await loadProgress(supabase);
  return NextResponse.json({ rank: p.rank, level: p.level, into: p.xp - p.levelStart, span: Math.max(1, p.nextLevelAt - p.levelStart), streak: p.streak.current });
}
