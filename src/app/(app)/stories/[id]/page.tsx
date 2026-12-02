import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import type { StoryMapping } from "@/lib/behavioral/themes";
import { StoryForm } from "@/components/behavioral/story-form";
import { MapStory, RetellDrill } from "@/components/behavioral/story-tools";
import { deleteStory, startStoryRound } from "@/app/actions/stories";

export const metadata: Metadata = { title: "Story" };
export const dynamic = "force-dynamic";

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: s } = await supabase.from("stories").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  const stale = Boolean(s.mapped_at && new Date(s.updated_at) > new Date(s.mapped_at));
  return (
    <div className="space-y-5">
      <div>
        <Link href="/stories" className="text-sm text-muted hover:text-text">← Story bank</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{s.title}</h1>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card><StoryForm story={{ id: s.id, title: s.title, situation: s.situation, task: s.task, action: s.action, result: s.result, metrics: s.metrics }} /></Card>
        <div className="space-y-4">
          <Card className="space-y-2"><h2 className="font-medium">Principles and values this story shows</h2><MapStory id={s.id} mapping={s.mapping as StoryMapping | null} stale={stale} /></Card>
          <Card className="space-y-2"><h2 className="font-medium">2-minute retell</h2><p className="text-xs text-muted">Interviewers expect a story in about two minutes, then dig in. Tell it without looking.</p><RetellDrill id={s.id} /></Card>
          <Card className="space-y-2">
            <h2 className="font-medium">Practise it live</h2>
            <p className="text-xs text-muted">A bar raiser keeps digging into this one story until the specifics run out. A values round tests it against your first target company&apos;s values.</p>
            <div className="flex flex-wrap gap-2">
              <form action={startStoryRound}><input type="hidden" name="story_id" value={s.id} /><input type="hidden" name="kind" value="bar_raiser" /><Button type="submit" size="sm">Bar-raiser deep dive</Button></form>
              <form action={startStoryRound}><input type="hidden" name="story_id" value={s.id} /><input type="hidden" name="kind" value="values" /><Button type="submit" size="sm" variant="secondary">Values round</Button></form>
            </div>
          </Card>
          <form action={deleteStory.bind(null, s.id)}><Button type="submit" size="sm" variant="ghost">Delete story</Button></form>
        </div>
      </div>
    </div>
  );
}
