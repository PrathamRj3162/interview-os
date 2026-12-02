import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";
import { E2E_ADMIN_EMAIL } from "../playwright.config";

/**
 * CS fundamentals v2 on the mock AI: a lesson's explain-it (key points need a verified quote; misses → cards),
 * predict-the-output graded on the server, a track quiz, and a fundamentals interview drawing from the bank with
 * key-point coverage in the report. Admin login, since new content is draft until approved.
 */
const PW = `Fund-pass-${Date.now()}`;
let uid = "";
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(4 * 60_000);
test.beforeAll(async () => {
  uid = await ensureConfirmedUser(E2E_ADMIN_EMAIL, PW, "Fun Damental");
  await admin().from("profiles").update({ full_name: "Fun Damental", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "java", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", uid);
});
test.afterAll(async () => { await deleteUserIfExists(E2E_ADMIN_EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_ADMIN_EMAIL);
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test("lesson + explain-it: only quoted key points count; misses become cards", async ({ page }) => {
  await login(page);
  await page.goto("/fundamentals/learn");
  await page.getByRole("link", { name: /Processes vs threads/ }).click();
  await expect(page.getByLabel("Diagram")).toContainText("Thread 1");
  const box = page.getByTestId("explain-it").first();
  await box.getByRole("textbox").fill("Each process has its own address space while threads share memory inside one process.");
  await box.getByRole("button", { name: "Check my answer" }).click();
  const res = box.getByTestId("explain-result");
  await expect(res).toContainText(/1\/5 key points covered/, { timeout: 20_000 });
  await expect(res).toContainText("“Each process has its”");
  const { count } = await admin().from("flashcards").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("topic", "Operating systems");
  expect(count).toBe(4);
});

test("predict the output is checked on the server", async ({ page }) => {
  await login(page);
  await page.goto("/fundamentals/predict?lang=java");
  expect(await page.content()).not.toContain("true\\nfalse\\ntrue"); // the answer isn't in the page
  const card = page.getByTestId("predict-card").filter({ hasText: "String pool and ==" });
  await card.getByRole("textbox").fill("true\nfalse\nfalse");
  await card.getByRole("button", { name: "Check" }).click();
  await expect(card.getByRole("status")).toContainText("Not quite");
  await card.getByRole("textbox").fill("true\nfalse\ntrue");
  await card.getByRole("button", { name: "Check" }).click();
  await expect(card.getByRole("status")).toContainText("Correct");
});

test("track quiz (Java) is listed for admins and graded on the server", async ({ page }) => {
  await login(page);
  await page.goto("/fundamentals");
  await expect(page.getByRole("heading", { name: "Java", exact: true })).toBeVisible();
  await page.goto("/fundamentals/java/quiz");
  await expect(page.locator("fieldset")).toHaveCount(10);
  expect(await page.content()).not.toMatch(/"answer":/);
});

test("fundamentals interview draws from the bank and reports key-point coverage", async ({ page }) => {
  const { data: iv } = await admin().from("mock_interviews").insert({ user_id: uid, kind: "fundamentals", difficulty: "medium", persona: "professional", mode: "mock", input_mode: "text", duration_min: 20, language: "java" }).select("id").single();
  await login(page);
  await page.goto(`/interview/${iv!.id}`);
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  for (const a of ["A process has its own address space and threads share the memory of their process.", "Isolation means one crash does not take down the others, but it costs memory.", "Indexes are usually B plus trees so range scans are cheap."]) {
    await page.getByLabel("Your answer").fill(a);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  }
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Yes, end" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
  const f = page.getByTestId("fundamentals-report");
  await expect(f.getByTestId("keypoint-coverage")).toHaveText(/^\d+%$/);
  await expect(f).toContainText("claim(s) didn't match your words and were discarded");
});
