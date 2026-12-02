import type { Metadata } from "next";
import Link from "next/link";
import { BookMarked } from "lucide-react";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { GOOGLEYNESS_THEMES, LP_THEMES, companyValueThemes, coverage, type StoryMapping, type Theme } from "@/lib/behavioral/themes";
import { StoryForm } from "@/components/behavioral/story-form";

export const metadata: Metadata = { title: "Story bank" };
export const dynamic = "force-dynamic";

type Row = { id: string; title: string; mapping: StoryMapping | null; mapped_at: string | null; updated_at: string };

function CoverageGrid({ title, themes, stories }: { title: string; themes: Theme[]; stories: Row[] }) {
  const cov = coverage(themes, stories);
  const gaps = cov.filter((c) => !c.stories.length).length;
  return (
    <Card className="space-y-2">
      <h3 className="font-medium">{title} <span className="text-xs font-normal text-muted">· {themes.length - gaps}/{themes.length} covered</span></h3>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {cov.map((c) => (
          <li key={c.theme.id} className={`flex items-center justify-between gap-2 rounded px-2 py-1 ${c.stories.length ? "bg-surface-2" : "border border-dashed border-warning/60 text-muted"}`} data-gap={c.stories.length ? undefined : "true"}>
            <span>{c.theme.label}</span>
            <span className="font-mono text-xs tabular-nums" title={c.stories.map((s) => s.title).join(", ")}>{c.stories.length || "gap"}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Your STAR stories, mapped to principles and values with verified quotes, and where the gaps are. */
export default async function StoriesPage() {
  const { supabase, user } = await requireUser();
  const [{ data }, { data: prof }] = await Promise.all([
    supabase.from("stories").select("id, title, mapping, mapped_at, updated_at").order("created_at"),
    supabase.from("profiles").select("target_companies").eq("id", user.id).maybeSingle(),
  ]);
  const stories = (data ?? []) as Row[];
  const companies = ((prof?.target_companies ?? []) as string[]).slice(0, 4);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Story bank</h1>
        <p className="text-sm text-muted">Write 8–10 real stories once, in STAR form. Each is mapped to Amazon&apos;s Leadership Principles, the themes Google describes as &ldquo;Googleyness&rdquo; and your target companies&apos; public values — a theme counts only when your own words show it. Then drill them: a 2-minute retell, a bar-raiser deep dive, or a values round.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3">
          <h2 className="text-lg font-medium">Your stories <span className="text-sm font-normal text-muted">({stories.length}/10 suggested)</span></h2>
          {stories.length === 0 ? <Card><p className="text-sm text-muted">No stories yet. Start with the project or problem you&apos;re proudest of.</p></Card> : (
            <ul className="space-y-2">
              {stories.map((s) => (
                <li key={s.id}>
                  <Link href={`/stories/${s.id}`} className="block rounded-lg border border-border p-3 hover:bg-surface-2">
                    <p className="flex items-center gap-2 font-medium"><BookMarked className="size-4 text-accent" aria-hidden />{s.title}</p>
                    <p className="mt-1 text-xs text-muted">{s.mapping ? (s.mapping.themes.map((t) => t.label).join(" · ") || "No themes shown yet") : "Not mapped yet"}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Card className="space-y-2">
            <h2 className="font-medium">Add a story</h2>
            <StoryForm />
          </Card>
        </div>
        <div className="space-y-3" data-testid="coverage">
          <h2 className="text-lg font-medium">Coverage</h2>
          <CoverageGrid title="Amazon Leadership Principles" themes={LP_THEMES} stories={stories} />
          <CoverageGrid title="Googleyness themes" themes={GOOGLEYNESS_THEMES} stories={stories} />
          {companies.map((c) => <CoverageGrid key={c} title={`${c} values`} themes={companyValueThemes(c)} stories={stories} />)}
          {!companies.length && <p className="text-xs text-muted">Add target companies in <Link href="/settings" className="underline">settings</Link> to see coverage of their values.</p>}
        </div>
      </div>
    </div>
  );
}
