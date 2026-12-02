import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";

/** Hard time limits on interviews: past time + grace the server refuses turns, the list says so, and the room closes itself. */
const stamp = Date.now();
const EMAIL = `interview-os-time-${stamp}@example.com`;
const PASSWORD = `Time-pass-${stamp}`;
let uid = "";
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(4 * 60_000);
test.beforeAll(async () => {
  uid = await ensureConfirmedUser(EMAIL, PASSWORD, "Kabir Test");
  await admin().from("profiles").update({ full_name: "Kabir Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "python", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", uid);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

const overdue = () => new Date(Date.now() - 30 * 60_000).toISOString(); // a 20-minute round that started 30 minutes ago

test("an interview past its time is closed: no new turns, labelled in the list, and the room builds the report", async ({ page }) => {
  const { data: iv } = await admin().from("mock_interviews").insert({ user_id: uid, kind: "behavioral", difficulty: "medium", persona: "behavioral", mode: "mock", input_mode: "text", duration_min: 20, started_at: overdue() }).select("id").single();
  await admin().from("interview_turns").insert([
    { interview_id: iv!.id, user_id: uid, role: "interviewer", content: "Tell me about a time you handled an outage." },
    { interview_id: iv!.id, user_id: uid, role: "candidate", content: "During my internship checkout latency jumped to 2.4 seconds; I found an N+1 query and batched it, bringing it back to 280 ms." },
  ]);
  await login(page);
  const res = await page.request.post(`/api/interview/${iv!.id}/turn`, { data: { action: "answer", content: "One more answer after time." } });
  expect(res.status()).toBe(409);
  expect((await res.json()).timeUp).toBe(true);
  await page.goto("/interview");
  await expect(page.getByText("Time up · open for report")).toBeVisible();
  await page.goto(`/interview/${iv!.id}`);
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
  const { data } = await admin().from("mock_interviews").select("status, started_at, ended_at").eq("id", iv!.id).single();
  expect(data!.status).toBe("completed");
  // The round ended when it closed (20 min + 2 min grace), not when the report was requested.
  expect(new Date(data!.ended_at!).getTime() - new Date(data!.started_at).getTime()).toBe(22 * 60_000);
});

test("an overdue interview with no answers ends as 'no answers'", async ({ page }) => {
  const { data: iv } = await admin().from("mock_interviews").insert({ user_id: uid, kind: "hr", difficulty: "easy", persona: "hr", mode: "mock", input_mode: "text", duration_min: 20, started_at: overdue() }).select("id").single();
  await login(page);
  await page.goto(`/interview/${iv!.id}`);
  await expect(page.getByRole("heading", { name: "Interview ended" })).toBeVisible({ timeout: 30_000 });
  const { data } = await admin().from("mock_interviews").select("status").eq("id", iv!.id).single();
  expect(data!.status).toBe("abandoned");
});
