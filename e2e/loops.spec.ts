import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";

/**
 * Phase E on the mock AI: the story bank (verified theme mapping, 2-minute retell, a bar-raiser round on a story),
 * and an Amazon-style loop run end to end — OA → 2 interviews → bar raiser — ending on the debrief page.
 */
const EMAIL = "interview-os-e2e-loops@example.com";
const PW = `Loop-pass-${Date.now()}`;
let uid = "";
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(8 * 60_000);
test.beforeAll(async () => {
  uid = await ensureConfirmedUser(EMAIL, PW, "Kabir Test");
  await admin().from("profiles").update({ full_name: "Kabir Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: ["Amazon"], preferred_language: "python", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", uid);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

/** Answers three times on the mock AI, then ends the round and waits for the report. */
async function finishInterview(page: Page) {
  const transcript = page.getByRole("region", { name: "Interview transcript" });
  // Wait for the interviewer's opening before answering.
  await expect(transcript).toContainText(/\w{3,}/, { timeout: 30_000 });
  for (const a of [
    "I owned the checkout service when latency doubled during a sale, so I profiled the slow queries first.",
    "I added an index and a cache for the product lookups, and I convinced the team to ship it behind a flag.",
    "Latency fell by forty percent within two weeks and I wrote a runbook so others could repeat it.",
  ]) {
    await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
    await expect(transcript.locator("p, div").filter({ hasText: /\S/ }).first()).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Your answer").fill(a);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    // The answer is saved once it shows in the transcript; then wait for the interviewer's reply to finish.
    await expect(transcript.getByText(a.slice(0, 40))).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel("Your answer")).toHaveValue("", { timeout: 30_000 });
  }
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Yes, end" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
}

test("story bank: STAR story, verified theme mapping, coverage, retell drill and a bar-raiser round", async ({ page }) => {
  await login(page);
  await page.goto("/stories");
  await expect(page.getByTestId("coverage")).toContainText("0/16 covered");
  const f = page.getByTestId("story-form");
  await f.getByLabel("Title").fill("Checkout latency during the sale");
  await f.getByLabel("Situation").fill("Customers abandoned carts because checkout took eight seconds during our biggest sale.");
  await f.getByLabel("Task").fill("I owned the payments service and had one week.");
  await f.getByLabel("Action").fill("I profiled the slowest queries, added an index and a cache, and convinced the team to ship behind a flag.");
  await f.getByLabel("Result").fill("Checkout latency fell 40% and cart abandonment dropped by a third.");
  await f.getByLabel("Metrics (optional)").fill("40% faster, 1 week");
  await f.getByRole("button", { name: "Save story" }).click();
  await expect(page).toHaveURL(/\/stories\/[0-9a-f-]{36}$/);
  const storyId = page.url().split("/").pop()!;

  // Mapping: the mock credits one theme with a real quote and invents one, which must be discarded.
  const m = page.getByTestId("story-mapping");
  await m.getByRole("button", { name: "Map to principles and values" }).click();
  await expect(m).toContainText("Customer Obsession", { timeout: 20_000 });
  await expect(m).toContainText("1 unsupported claim(s) were discarded");
  await page.goto("/stories");
  await expect(page.getByTestId("coverage")).toContainText("1/16 covered");
  await page.goto(`/stories/${storyId}`);

  // 2-minute retell.
  const r = page.getByTestId("retell-drill");
  await r.getByRole("button", { name: "Start the 2-minute retell" }).click();
  await r.getByLabel("Your retell").fill("Customers abandoned carts during the sale. I profiled the queries and I added a cache, and latency fell 40% in 1 week.");
  await r.getByRole("button", { name: "Done" }).click();
  const res = r.getByTestId("retell-result");
  await expect(res).toContainText("STAR parts recalled", { timeout: 20_000 });
  await expect(res).toContainText("within two minutes");
  await expect(res).toContainText(/Numbers recalled: \d\/\d/);

  // Bar-raiser round on this story.
  await page.getByRole("button", { name: "Bar-raiser deep dive" }).click();
  await expect(page).toHaveURL(/\/interview\/[0-9a-f-]{36}$/);
  const ivId = page.url().split("/").pop()!;
  const { data: iv } = await admin().from("mock_interviews").select("kind, story_id").eq("id", ivId).single();
  expect(iv).toEqual({ kind: "bar_raiser", story_id: storyId });
});

test("Amazon-style loop end to end: OA → 2 interviews → bar raiser → debrief", async ({ page }) => {
  await login(page);
  await page.goto("/loops");
  const card = page.getByTestId("loop-Amazon");
  await expect(card).toContainText("Interviewing at Amazon");
  await card.getByLabel("Practise every round (no elimination)").check();
  await card.getByRole("button", { name: "Start loop" }).click();
  await expect(page).toHaveURL(/\/loops\/[0-9a-f-]{36}$/);
  const loopUrl = page.url();
  await expect(page.getByTestId("loop-round")).toHaveCount(4);

  // Round 1: the OA. Its 85 minutes are fast-forwarded by moving the start back; the server auto-submits both sections.
  await page.getByRole("button", { name: "Start round" }).click();
  await expect(page).toHaveURL(/\/oa\/[0-9a-f-]{36}$/);
  const oaId = page.url().split("/").pop()!;
  const { data: oa } = await admin().from("oa_attempts").select("sections, loop_id").eq("id", oaId).single();
  expect(oa!.loop_id).toBe(loopUrl.split("/").pop());
  const sections = oa!.sections as { startedAt?: string }[];
  sections[0].startedAt = new Date(Date.now() - 3 * 3600_000).toISOString();
  await admin().from("oa_attempts").update({ sections }).eq("id", oaId);
  await page.reload();
  await expect(page).toHaveURL(/\/result$/);
  await page.getByTestId("back-to-loop").click();
  await expect(page.getByTestId("loop-round").nth(0)).toHaveAttribute("data-status", "done");

  // Rounds 2–4: two coding interviews with Leadership Principles, then the bar raiser.
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByTestId("loop-round").nth(i)).toHaveAttribute("data-status", "active");
    await page.getByRole("button", { name: "Start round" }).click();
    await expect(page).toHaveURL(/\/interview\/[0-9a-f-]{36}$/);
    const { data: row } = await admin().from("mock_interviews").select("kind, company").eq("id", page.url().split("/").pop()!).single();
    expect(row).toEqual({ kind: i === 3 ? "bar_raiser" : "dsa", company: "Amazon" });
    await finishInterview(page);
    await page.getByTestId("back-to-loop").click();
    await expect(page.getByTestId("loop-round").nth(i)).toHaveAttribute("data-status", "done");
  }

  // Debrief: one decision from every round, with evidence and what wasn't measured.
  const d = page.getByTestId("debrief");
  await expect(d).toBeVisible();
  await expect(page.getByTestId("loop-decision")).toHaveText(/Hire|No Hire|Lean Hire/);
  await expect(d).toContainText("Computed in code");
  await expect(d).toContainText("System design wasn't tested in this loop.");
  await expect(d).toContainText("Bar raiser");
  const { data: loop } = await admin().from("loops").select("status, debrief").eq("id", loopUrl.split("/").pop()!).single();
  expect(loop!.status).toBe("completed");
});
