import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";

/**
 * Online assessment exam mode on the fixture preset (15-second sections): a full sectional mock where sections
 * auto-submit when their timer runs out, a manual submit, section-wise results, weak topics into the planner,
 * and the answer key column unreadable by the candidate.
 */
const EMAIL = "interview-os-e2e-oa@example.com";
const PW = `Oa-pass-${Date.now()}`;
let uid = "";
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(3 * 60_000);
test.beforeAll(async () => {
  uid = await ensureConfirmedUser(EMAIL, PW, "Asha Test");
  await admin().from("profiles").update({ full_name: "Asha Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "python", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", uid);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test("a full sectional mock: timed sections auto-submit, results are section-wise", async ({ page }) => {
  await login(page);
  await page.goto("/oa");
  await page.getByTestId("preset-e2e-mini").getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/oa\/[0-9a-f-]{36}$/);
  const attemptId = page.url().split("/").pop()!;

  // Section 1 (numerical, 15 s): answer one question, then let the timer run out.
  await expect(page.getByTestId("oa-section-name")).toHaveText("Numerical");
  await expect(page.getByTestId("oa-question")).toHaveCount(3);
  await page.getByTestId("oa-question").first().locator("label").first().click();
  await expect(page.getByTestId("oa-section-name")).toHaveText("Work style", { timeout: 40_000 });

  // The answer key is not readable by the candidate, even with their own session.
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  await sb.auth.signInWithPassword({ email: EMAIL, password: PW });
  expect((await sb.from("oa_attempts").select("secret").eq("id", attemptId)).error).not.toBeNull();
  expect((await sb.from("oa_attempts").select("results").eq("id", attemptId)).data).toHaveLength(1);
  expect((await sb.from("oa_attempts").update({ tab_switches: 0 }).eq("id", attemptId).select()).data ?? []).toHaveLength(0);

  // Section 2: submit manually.
  await page.getByTestId("oa-question").first().locator("label").nth(1).click();
  await page.getByRole("button", { name: "Submit section" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit" }).click();

  // Section 3 (coding): exam mode, then the timer runs out and the result page opens.
  await expect(page.getByTestId("oa-section-name")).toHaveText("Coding", { timeout: 20_000 });
  await expect(page.getByText("Exam mode: pasting into the editor is turned off.")).toBeVisible();
  await expect(page).toHaveURL(/\/result$/, { timeout: 45_000 });

  const sections = page.getByTestId("oa-section-result");
  await expect(sections).toHaveCount(3);
  await expect(sections.nth(0)).toContainText("Auto-submitted when time ran out");
  await expect(sections.nth(0).getByTestId("oa-score")).toHaveText(/^[01]\/3 correct$/);
  await expect(sections.nth(1)).not.toContainText("Auto-submitted");
  await expect(sections.nth(2)).toContainText("Auto-submitted when time ran out");
  await expect(sections.nth(2)).toContainText("not submitted");
  await expect(page.getByTestId("oa-overall")).toHaveText(/^\d+%$/);

  // Unsolved problem (and any weak topic) becomes a study-plan task.
  const { count } = await admin().from("study_tasks").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("source", "assessment");
  expect(count).toBeGreaterThanOrEqual(1);
});

test("aptitude and work-style practice are checked on the server with worked explanations", async ({ page }) => {
  await login(page);
  await page.goto("/oa/aptitude?topic=percentages");
  const card = page.getByTestId("apt-card").first();
  await card.locator("label").first().click();
  await expect(card.getByRole("status")).toContainText(/Correct|Not quite/);
  await expect(card.getByRole("status")).toContainText("of");
  await page.goto("/oa/work-style");
  const ws = page.getByTestId("ws-card").first();
  await ws.locator("label").first().click();
  await expect(ws.getByRole("status")).toContainText(/Correct|Not quite/);
});

test("an abandoned attempt is auto-submitted by the server: the hub never shows an expired test as running", async ({ page }) => {
  await login(page);
  await page.goto("/oa");
  await page.getByTestId("preset-e2e-mini").getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/oa\/[0-9a-f-]{36}$/);
  const attemptId = page.url().split("/").pop()!;
  // Leave the page and move the clock: the first section started an hour ago, so every section has run out.
  await page.goto("/dashboard");
  const { data } = await admin().from("oa_attempts").select("sections").eq("id", attemptId).single();
  const sections = (data!.sections as { startedAt?: string }[]).map((s, i) => (i === 0 ? { ...s, startedAt: new Date(Date.now() - 3600_000).toISOString() } : s));
  await admin().from("oa_attempts").update({ sections }).eq("id", attemptId);
  await page.goto("/oa");
  await expect(page.getByText(/in progress/)).toHaveCount(0);
  const { data: after } = await admin().from("oa_attempts").select("status").eq("id", attemptId).single();
  expect(after!.status).toBe("completed");
});

test("End now finishes every remaining section and opens the result", async ({ page }) => {
  await login(page);
  await page.goto("/oa");
  await page.getByTestId("preset-e2e-mini").getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/oa\/[0-9a-f-]{36}$/);
  const attemptId = page.url().split("/").pop()!;
  await page.goto("/oa");
  await expect(page.getByText(/auto-submits at/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByTestId("end-oa").click();
  await expect(page).toHaveURL(new RegExp(`/oa/${attemptId}/result$`), { timeout: 30_000 });
  const { data } = await admin().from("oa_attempts").select("status").eq("id", attemptId).single();
  expect(data!.status).toBe("completed");
});
