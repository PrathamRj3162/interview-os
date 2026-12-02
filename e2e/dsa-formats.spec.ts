import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";
import { MUTATION_BY_SLUG } from "../src/lib/dsa/mutations";

/**
 * Phase F DSA formats on the mock AI: a debugging round graded on its planted bugs (fix verified by the real Judge0,
 * the only external call), a two-problem round whose report shows the time split, and a write-the-tests round
 * scored by planted bugs caught.
 */
const stamp = Date.now();
const EMAIL = `interview-os-formats-${stamp}@example.com`;
const PASSWORD = `Fmt-pass-${stamp}`;
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(6 * 60_000);

test.beforeAll(async () => {
  const id = await ensureConfirmedUser(EMAIL, PASSWORD, "Ira Test");
  await admin().from("profiles").update({ full_name: "Ira Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "javascript", daily_hours: 2, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", id);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

async function start(page: Page, kindName: string, duration?: string) {
  await page.goto("/interview/new");
  await page.getByRole("radio", { name: kindName }).check({ force: true });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Answer by").selectOption("text");
  if (duration) await page.getByLabel("Duration").selectOption(duration);
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page).toHaveURL(/\/interview\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  return page.url().split("/").pop()!;
}

async function answer(page: Page, text: string) {
  const transcript = page.getByRole("region", { name: "Interview transcript" });
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Your answer").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(transcript.getByText(text.slice(0, 40))).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Your answer")).toHaveValue("", { timeout: 30_000 });
}

async function endRound(page: Page) {
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Yes, end" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
}

async function typeCode(page: Page, code: string) {
  const editor = page.getByTestId("code-editor");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}

test("debugging round: planted bugs are graded — fixed by tests, explained by your words", async ({ page }) => {
  await login(page);
  const id = await start(page, "Debugging round");
  const { data: iv } = await admin().from("mock_interviews").select("format, workspace, language").eq("id", id).single();
  const f = iv!.format as { slug: string; bugs: string[] };
  expect(f.bugs.length).toBeGreaterThanOrEqual(2);
  const mp = MUTATION_BY_SLUG[f.slug];
  expect((iv!.workspace as { code: string }).code).not.toBe(mp.source); // the editor starts with the buggy version
  await expect(page.getByText(new RegExp(`has ${f.bugs.length} bugs planted`))).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Language")).toBeDisabled();

  await answer(page, "I ran the examples first and the loop bound looked wrong, so I traced the smallest failing case by hand.");
  await typeCode(page, mp.source);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByText("All tests passed")).toBeVisible({ timeout: 90_000 });
  await answer(page, "After fixing each bug I re-ran the tests, and every hidden test now passes on the final version.");
  await endRound(page);

  const d = page.getByTestId("debug-report");
  await expect(d.getByTestId("debug-fixed")).toHaveText(`${f.bugs.length}/${f.bugs.length}`);
  await expect(d).toContainText("explained");
  // Fixes aren't counted as solves of the bank problem.
  const { data: subs } = await admin().from("submissions").select("problem_slug").eq("interview_id", id);
  expect(subs!.every((s) => s.problem_slug === `dbg:${f.slug}`)).toBe(true);
});

test("two-problem round: moving on is server-timed and the report shows the time split", async ({ page }) => {
  await login(page);
  const id = await start(page, "Two-problem coding round", "45");
  const { data: before } = await admin().from("mock_interviews").select("format, problem_slug").eq("id", id).single();
  const slugs = (before!.format as { slugs: string[] }).slugs;
  expect(before!.problem_slug).toBe(slugs[0]);
  await expect(page.getByTestId("pair-bar")).toContainText("Problem 1 of 2");
  await answer(page, "This asks for the target pair; I would use a hash map from value to index in one pass.");
  await page.getByRole("button", { name: "Next problem →" }).click();
  await expect(page.getByTestId("pair-bar")).toContainText("Problem 2 of 2", { timeout: 20_000 });
  const { data: after } = await admin().from("mock_interviews").select("format, problem_slug").eq("id", id).single();
  expect(after!.problem_slug).toBe(slugs[1]);
  expect((after!.format as { switchedAt: string | null }).switchedAt).not.toBeNull();
  await answer(page, "For the second problem I would sort first and then sweep from left to right keeping a running best.");
  await endRound(page);

  const p = page.getByTestId("pair-report");
  await expect(p.getByTestId("pair-problem")).toHaveCount(2);
  await expect(p.getByTestId("pair-minutes").first()).toHaveText(/^\d+ min$/);
  await expect(p).toContainText("You moved on at");
});

test("write-the-tests round: tests are checked against planted bugs and scored", async ({ page }) => {
  await login(page);
  const id = await start(page, "Write-the-tests round");
  const { data: iv } = await admin().from("mock_interviews").select("format").eq("id", id).single();
  expect((iv!.format as { slug: string }).slug).toBeTruthy();
  const tw = page.getByTestId("test-writing");
  await expect(tw).toBeVisible();
  await tw.getByRole("textbox", { name: /Your tests/ }).fill("# first a bad line\nnot json => 1");
  await tw.getByRole("button", { name: "Check my tests" }).click();
  await expect(tw.getByTestId("tw-summary")).toContainText("0 valid tests");
  await expect(tw).toContainText("Line 2:");
  await answer(page, "I start with the examples, then empty and single-element inputs, then the boundaries where an off-by-one would show.");
  await endRound(page);
  const r = page.getByTestId("tw-report");
  await expect(r.getByTestId("tw-caught")).toHaveText(/^0\/\d+$/);
  await expect(r).toContainText("Missed");
});
