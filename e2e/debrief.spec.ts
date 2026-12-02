import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";

/** Report debrief on the mock AI: scorecard, honest trend, "Was this feedback accurate?", real outcome logging. */
const stamp = Date.now();
const EMAIL = `interview-os-debrief-${stamp}@example.com`;
const PASSWORD = `Deb-pass-${stamp}`;
let uid = "";
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(4 * 60_000);
test.beforeAll(async () => {
  uid = await ensureConfirmedUser(EMAIL, PASSWORD, "Rhea Test");
  await admin().from("profiles").update({ full_name: "Rhea Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "python", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", uid);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test("report debrief: scorecard, honest trend, feedback accuracy; real outcomes on Progress", async ({ page }) => {
  const { data: iv } = await admin().from("mock_interviews").insert({ user_id: uid, kind: "behavioral", difficulty: "medium", persona: "behavioral", mode: "mock", input_mode: "text", duration_min: 20 }).select("id").single();
  await login(page);
  await page.goto(`/interview/${iv!.id}`);
  const transcript = page.getByRole("region", { name: "Interview transcript" });
  for (const a of [
    "During my internship the checkout latency jumped from 300 ms to 2.4 seconds during a sale and I was on call.",
    "I profiled the endpoint, found an N+1 query and shipped a batched query behind a feature flag that night.",
    "Latency dropped back to 280 ms and abandonment fell from 9 to 6 percent; I added a query-count alert afterwards.",
  ]) {
    await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
    await page.getByLabel("Your answer").fill(a);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(transcript.getByText(a.slice(0, 40))).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel("Your answer")).toHaveValue("", { timeout: 30_000 });
  }
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Yes, end" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });

  const sc = page.getByTestId("scorecard");
  await expect(sc.getByTestId("sc-row").first()).toBeVisible();
  await expect(sc.getByTestId("sc-verdict")).not.toBeEmpty();
  await expect(sc.getByTestId("sc-confidence")).toHaveText(/high|medium|low/i);
  await expect(sc.getByTestId("sc-advance")).toHaveText(/Yes|No|Can't tell/);
  await expect(sc.getByTestId("sc-not-measured")).toContainText("Technical depth");
  await expect(page.getByTestId("trend")).toContainText("A trend needs 3 earlier rounds");
  const { data: stored } = await admin().from("mock_interviews").select("report").eq("id", iv!.id).single();
  expect((stored!.report as { scorecard?: unknown }).scorecard).toBeTruthy();

  const fa = page.getByTestId("feedback-accurate");
  await fa.getByRole("button", { name: "Partly" }).click();
  await expect(fa.getByRole("status")).toContainText("Thanks");
  const { data: fb } = await admin().from("report_feedback").select("accurate").eq("interview_id", iv!.id).single();
  expect(fb!.accurate).toBe("partly");

  await page.goto("/progress");
  const oc = page.getByTestId("outcomes");
  await oc.getByLabel("Company").fill("Acme Test Co");
  await oc.getByLabel("Stage").selectOption("technical");
  await oc.getByLabel("Result").selectOption("passed");
  await oc.getByRole("button", { name: "Log it" }).click();
  await expect(oc).toContainText("Acme Test Co", { timeout: 15_000 });
  await oc.getByRole("button", { name: "Delete Acme Test Co outcome" }).click();
  await expect(oc).not.toContainText("Acme Test Co", { timeout: 15_000 });
});
