import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { deadlineOf, loadAttempt, settle } from "@/lib/ai-round/server";
import { getPack, packView } from "@/lib/ai-round/grade";
import { AiRoundWorkspace } from "@/components/ai-round/workspace";

export const metadata: Metadata = { title: "AI-assisted round" };
export const dynamic = "force-dynamic";
const requestNow = () => Date.now();

export default async function AiRoundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const found = await loadAttempt(id, user.id);
  if (!found) notFound();
  const a = await settle(found);
  if (a.status === "completed") redirect(`/ai-round/${id}/report`);
  const view = packView(a.pack_slug);
  const pack = getPack(a.pack_slug);
  if (!view || !pack) notFound();
  return <AiRoundWorkspace id={id} title={view.title} stack={view.stack} mode={a.mode} deadline={deadlineOf(a)} serverNow={requestNow()} original={view.files} files={{ ...view.files, ...a.files }} version={a.version} visibleTotal={pack.meta.visibleTests} hiddenTotal={pack.meta.hiddenTests} />;
}
