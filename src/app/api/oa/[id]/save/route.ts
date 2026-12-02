import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";
import { loadAttempt, saveSectionAnswers, settle } from "@/lib/oa/server";

const bodySchema = z.object({
  events: z.array(z.unknown()).max(10).default([]),
  workspace: z.object({ language: z.enum(["python", "javascript", "cpp", "java"]), code: z.string().max(50000) }).optional(),
});

/** Autosave for an OA coding problem (the shared editor posts {events, workspace}; events aren't used in an OA). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const { user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const a = await loadAttempt(id, user.id);
  if (!a) return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const row = await settle(a.row, a.preset);
  if (parsed.data.workspace) {
    const ok = await saveSectionAnswers(row, row.current_section, { code: { slug, ...parsed.data.workspace } });
    if (!ok) return NextResponse.json({ error: "This section has ended." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
