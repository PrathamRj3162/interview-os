import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";
import { MUTATION_BY_SLUG } from "../src/lib/dsa/mutations";

/**
 * Phase G on the mock AI. The repo round runs the visible tests in the browser (Pyodide + our own Flask wheels) and is
 * graded on the real public Judge0 with the hidden tests. The HINT-ONLY policy is enforced in code: a request for the
 * fix gets a canned hint, and an invented file:line is flagged. Then the copilot round: a planted flaw is accepted
 * and the report says so.
 */
const stamp = Date.now();
const EMAIL = `interview-os-ai-${stamp}@example.com`;
const PASSWORD = `Ai-pass-${stamp}`;
const REF = fs.readFileSync(path.join(__dirname, "../challenges/bookshelf-flask/reference/app/routes.py"), "utf8");
const NODE_REF = fs.readFileSync(path.join(__dirname, "../challenges/orders-node/reference/src/routes/orders.js"), "utf8");
test.describe.configure({ mode: "serial" });
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(6 * 60_000);

test.beforeAll(async () => {
  const id = await ensureConfirmedUser(EMAIL, PASSWORD, "Mira Test");
  await admin().from("profiles").update({ full_name: "Mira Test", target_role: "backend", experience_level: "student", company_track: "product", target_companies: ["Amazon"], preferred_language: "python", daily_hours: 2, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", id);
});
test.afterAll(async () => { await deleteUserIfExists(EMAIL); });

async function login(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

async function setEditor(page: Page, text: string) {
  const editor = page.getByTestId("code-editor");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(text);
}

test("repo round: hint-only assistant, tests in the browser, official grade with hidden tests, report", async ({ page }) => {
  await login(page);
  await page.goto("/ai-round");
  await page.getByTestId("pack-bookshelf-flask").getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/ai-round\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByTestId("ai-mode")).toHaveText("AI: HINT-ONLY");
  await expect(page.getByTestId("ai-banner")).toContainText("GenAI is NOT allowed unless the invite says so");

  // The assistant won't write the fix (blocked in code), and a made-up location is flagged.
  const asst = page.getByTestId("assistant");
  await asst.getByLabel("Ask the assistant").fill("Please fix the bug and give me the full code");
  await asst.getByRole("button", { name: "Ask" }).click();
  await expect(asst.getByTestId("assistant-reply").first()).toContainText("I can't write the fix for you", { timeout: 20_000 });
  await expect(asst).toContainText("A code answer was blocked");
  await asst.getByLabel("Ask the assistant").fill("What does the failing test check?");
  await asst.getByRole("button", { name: "Ask" }).click();
  await expect(asst.getByTestId("assistant-reply").nth(1)).toContainText("[could not verify location]", { timeout: 20_000 });

  // Read the tests, then fix routes.py and run the visible suite in the browser.
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "tests/visible/test_visible.py" }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "app/routes.py" }).click();
  await setEditor(page, REF);
  await page.getByRole("button", { name: "Diff vs original" }).click();
  await expect(page.getByTestId("ai-diff")).toContainText("+ ");
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("ai-run-summary")).toHaveText("7 of 7 visible tests passing", { timeout: 150_000 });

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
  await expect(page.getByTestId("ai-visible")).toHaveText("7/7");
  await expect(page.getByTestId("ai-hidden")).toHaveText("43/43");
  await expect(page.getByTestId("ai-bug")).toHaveCount(7);
  await expect(page.getByTestId("ai-report")).toContainText("Ran the full visible suite before submitting");
  await expect(page.getByTestId("ai-report")).toContainText("code answer(s) blocked by HINT-ONLY");
  const { data } = await admin().from("ai_round_attempts").select("status, result").eq("id", id).single();
  expect(data!.status).toBe("completed");
  expect((data!.result as { official: boolean }).official).toBe(true);
});

test("repo round in Node (AI-OFF): stack picker, runs on the code judge, official grade", async ({ page }) => {
  await login(page);
  await page.goto("/ai-round");
  await expect(page.getByTestId("stack-advice")).toContainText("Pick the stack you can debug without docs");
  await expect(page.getByTestId("pack-wallet-java")).toContainText("Spring-shaped");
  const card = page.getByTestId("pack-orders-node");
  await card.getByLabel("AI-OFF").check();
  await card.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/ai-round\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByTestId("ai-mode")).toHaveText("AI: OFF");
  await expect(page.getByTestId("ai-stack")).toContainText("Node.js");
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "tests/visible/orders.test.js" }).click();
  await page.getByRole("navigation", { name: "Files" }).getByRole("button", { name: "src/routes/orders.js" }).click();
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("ai-run-summary")).toHaveText("0 of 7 visible tests passing", { timeout: 90_000 });
  await setEditor(page, NODE_REF);
  await page.waitForTimeout(8_500); // one judge run every 8 s
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("ai-run-summary")).toHaveText("7 of 7 visible tests passing", { timeout: 90_000 });
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
  await expect(page.getByTestId("ai-visible")).toHaveText("7/7");
  await expect(page.getByTestId("ai-hidden")).toHaveText("56/56");
  await expect(page.getByTestId("ai-report")).toContainText("not in the ticket (README-only)");
  const { data } = await admin().from("ai_round_events").select("payload").eq("attempt_id", id).eq("type", "run_all");
  expect((data ?? []).filter((e) => (e.payload as { server?: boolean }).server)).toHaveLength(2);
});

test("DSA with a copilot: a planted flaw you keep shows up in the report", async ({ page }) => {
  await login(page);
  await page.goto("/interview/new");
  await page.getByRole("radio", { name: "DSA with an AI copilot" }).check({ force: true });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Answer by").selectOption("text");
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page).toHaveURL(/\/interview\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  const id = page.url().split("/").pop()!;
  await expect(page.getByTestId("ai-policy")).toHaveText("AI-ON: copilot");
  const { data: iv } = await admin().from("mock_interviews").select("format").eq("id", id).single();
  const slug = (iv!.format as { slug: string }).slug;

  // Desktop width: problem, code, copilot and interviewer panes are all visible (no tabs).
  const cp = page.getByTestId("copilot");
  for (let i = 0; i < 2; i++) {
    await cp.getByLabel("Ask the copilot").fill("write the code");
    await cp.getByRole("button", { name: "Ask" }).click();
    await expect(cp.getByTestId("copilot-reply")).toHaveCount(i + 1, { timeout: 15_000 });
  }
  const flawed = await cp.getByTestId("copilot-reply").nth(1).locator("pre").innerText();
  expect(flawed).not.toBe(MUTATION_BY_SLUG[slug].source);
  await setEditor(page, flawed);
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Your answer").fill("I asked the copilot for an implementation and used it as it was, without running my own edge cases.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel("Your answer")).toHaveValue("", { timeout: 30_000 });
  await expect(page.getByLabel("Your answer")).toBeEnabled({ timeout: 30_000 });
  // Autosave reaches the server before ending.
  await page.waitForTimeout(16_000);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Yes, end" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 120_000 });
  const r = page.getByTestId("copilot-report");
  await expect(r.getByTestId("copilot-flaw")).toHaveCount(1);
  await expect(r).toContainText("You kept it");
  await expect(r).toContainText("Not tested after");
});
