import { test, expect, type Page } from "@playwright/test";
import { ensureConfirmedUser, deleteUserIfExists, admin } from "./helpers";
import { E2E_ADMIN_EMAIL } from "../playwright.config";

/** SQL lab: Postgres (PGlite) in a browser worker under the CSP; a window-function query is graded by result set. */
const PW = `Sql-pass-${Date.now()}`;
let adminId = "";
test.skip(!!process.env.E2E_BASE_URL, "local test server only");
test.setTimeout(3 * 60_000);
test.beforeAll(async () => {
  adminId = await ensureConfirmedUser(E2E_ADMIN_EMAIL, PW, "Sequel Tester");
  await admin().from("profiles").update({ full_name: "Sequel Tester", target_role: "backend", experience_level: "student", company_track: "product", target_companies: [], preferred_language: "java", daily_hours: 1, dsa_level: 3, system_design_level: 2, learning_style: "mixed", onboarded_at: new Date().toISOString() }).eq("id", adminId);
});
test.afterAll(async () => { await deleteUserIfExists(E2E_ADMIN_EMAIL); });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_ADMIN_EMAIL);
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test("window-function query graded correctly; wrong one rejected; no CSP violations", async ({ page }) => {
  const csp: string[] = [];
  page.on("console", (m) => { if (/Content.Security.Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
  await login(page);
  await page.goto("/fundamentals/sql/nth-highest-dense");
  const lab = page.getByTestId("sql-lab");
  await expect(lab.getByRole("button", { name: "Check answer" })).toBeEnabled({ timeout: 60_000 });
  // A wrong answer that ignores ties.
  await lab.getByLabel("Your query (Postgres)").fill("select salary from employees order by salary desc offset 2 limit 1");
  await lab.getByRole("button", { name: "Check answer" }).click();
  await expect(lab.getByTestId("sql-verdict")).not.toContainText("Correct");
  // A different correct query using a window function.
  await lab.getByLabel("Your query (Postgres)").fill("with r as (select distinct salary, dense_rank() over (order by salary desc) as k from employees) select salary from r where k = 3");
  await lab.getByRole("button", { name: "Check answer" }).click();
  await expect(lab.getByTestId("sql-verdict")).toContainText("Correct");
  await expect(lab.getByTestId("sql-reference")).toBeVisible();
  await expect.poll(async () => (await admin().from("user_progress").select("status").eq("user_id", adminId).eq("item_slug", "sql:nth-highest-dense").maybeSingle()).data?.status, { timeout: 15_000 }).toBe("completed");
  // Writes are rolled back: data is unchanged afterwards.
  await lab.getByLabel("Your query (Postgres)").fill("delete from employees returning id");
  await lab.getByRole("button", { name: "Run", exact: true }).click();
  await lab.getByRole("button", { name: "employees" }).click();
  await expect(page.getByText("12 rows")).toBeVisible();
  expect(csp, csp.join("\n")).toEqual([]);
});
