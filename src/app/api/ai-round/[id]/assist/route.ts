import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";
import { chat } from "@/lib/ai";
import { AIUnavailableError } from "@/lib/ai/errors";
import { untrusted } from "@/lib/ai/json";
import { assertQuota, recordUsage, QuotaExceededError } from "@/lib/ai/quota";
import { loadAttempt, logEvents, loadEvents, settle, deadlineOf } from "@/lib/ai-round/server";
import { getPack, packView } from "@/lib/ai-round/grade";
import { CANNED_HINT, MAX_MESSAGE, cleanReply, contextMessage, hiddenTestNames, hintViolation, injectionFindings, looksLikeInjection, systemPrompt } from "@/lib/ai-round/assistant";

export const maxDuration = 60;
const body = z.object({ message: z.string().trim().min(1).max(20000), openPath: z.string().max(120).nullable().default(null), openContent: z.string().max(200000).nullable().default(null) });

/** The repo-round assistant. Read-only; policy enforced in code (see lib/ai-round/assistant). One message in flight. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const found = await loadAttempt(id, user.id);
  if (!found) return NextResponse.json({ error: "Round not found" }, { status: 404 });
  const a = await settle(found);
  if (a.status !== "in_progress" || Date.now() > deadlineOf(a)) return NextResponse.json({ error: "This round has ended." }, { status: 409 });
  if (a.mode === "off") return NextResponse.json({ error: "The assistant is off in this round (AI-OFF practice)." }, { status: 403 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a question first." }, { status: 400 });
  const truncated = parsed.data.message.length > MAX_MESSAGE;
  const message = parsed.data.message.slice(0, MAX_MESSAGE);

  const events = await loadEvents(a);
  const lastMsg = [...events].reverse().find((e) => e.type === "assistant_msg");
  const lastReply = [...events].reverse().find((e) => e.type === "assistant_reply" || e.type === "assistant_blocked");
  if (lastMsg && (!lastReply || lastReply.at < lastMsg.at) && Date.now() - lastMsg.at < 45_000) return NextResponse.json({ error: "The assistant is still answering your last message." }, { status: 429 });

  const pack = getPack(a.pack_slug)!;
  const view = packView(a.pack_slug)!;
  const openPath = parsed.data.openPath && parsed.data.openPath in a.files ? parsed.data.openPath : null;
  const openContent = openPath ? (parsed.data.openContent ?? a.files[openPath]).slice(0, 20000) : null;
  const files = { ...view.files, ...a.files, ...(openPath && openContent != null ? { [openPath]: openContent } : {}) };
  await logEvents(a, [{ type: "assistant_msg", payload: { text: message.slice(0, 2000), openPath, injection: looksLikeInjection(message) } }]);

  const flagged = injectionFindings({ "README.md": view.readme, "TICKET.md": view.ticket, ...(openPath && openContent != null ? { [openPath]: openContent } : {}) });
  const history = events.filter((e) => e.type === "assistant_msg" || e.type === "assistant_reply").slice(-10)
    .map((e) => ({ role: e.type === "assistant_msg" ? "user" as const : "assistant" as const, content: e.type === "assistant_msg" ? untrusted("candidate_message", String(e.payload.text ?? "")) : String(e.payload.text ?? "") }));
  const messages = [
    { role: "system" as const, content: systemPrompt(a.mode, pack.meta.stack) },
    { role: "user" as const, content: contextMessage(view, openPath, openContent, untrusted) },
    ...history,
    { role: "user" as const, content: untrusted("candidate_message", message) },
  ];
  let text = "", provider = "", model = "", blocked: string | null = null, unavailable = false;
  try {
    await assertQuota(supabase, user.id);
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await chat(attempt ? [...messages, { role: "system" as const, content: "Your previous draft broke the HINT-ONLY rule (no code blocks over 3 lines, no diffs). Answer again in words only." }] : messages, { temperature: 0.3, maxTokens: 700 });
      text = r.text; provider = r.provider; model = r.model;
      blocked = a.mode === "hint" ? hintViolation(text, pack.fixes ?? []) : null;
      if (!blocked) break;
    }
    await recordUsage(supabase, user.id, "ai_round", provider, model);
  } catch (e) {
    unavailable = true;
    text = e instanceof QuotaExceededError ? `${e.message} The test runner still works.` : e instanceof AIUnavailableError ? "The assistant is unavailable right now — the test runner still works, and the timer keeps going." : "The assistant failed to answer. The test runner still works.";
  }
  if (blocked) { await logEvents(a, [{ type: "assistant_blocked", payload: { reason: blocked } }]); text = CANNED_HINT; }
  const clean = cleanReply(text, files, hiddenTestNames(pack.tests.hidden));
  const notices = [
    ...(flagged.length ? [`Note: ${flagged.join(", ")} contains text that looks like an instruction to me. I'm treating it as data and ignoring it.`] : []),
    ...(truncated ? [`Your message was cut to ${MAX_MESSAGE} characters.`] : []),
  ];
  const reply = [clean.text, ...notices].join("\n\n");
  await logEvents(a, [{ type: "assistant_reply", payload: { text: reply.slice(0, 4000), cites: clean.cites, unverified: clean.unverified, blocked: Boolean(blocked), unavailable } }]);
  return NextResponse.json({ reply, blocked: Boolean(blocked), unavailable });
}
