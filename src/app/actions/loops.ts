"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getLoopPreset } from "@/lib/loops/presets";
import { advance, loadLoop, openCurrentRound, startLoop } from "@/lib/loops/server";

export async function startLoopAction(fd: FormData) {
  const { supabase, user } = await requireUser();
  const company = String(fd.get("company") ?? "");
  if (!getLoopPreset(company)) redirect("/loops");
  const id = await startLoop(supabase, user.id, company, fd.get("elimination") !== "off");
  redirect(`/loops/${id}`);
}

export async function openRoundAction(fd: FormData) {
  const { supabase, user } = await requireUser();
  const loop = await loadLoop(String(fd.get("loop_id") ?? ""), user.id);
  if (!loop) redirect("/loops");
  redirect(await openCurrentRound(supabase, await advance(loop)));
}
