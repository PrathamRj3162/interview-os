import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { SQL_SCHEMAS } from "@/lib/sql/schemas";
import { SQL_QUESTIONS } from "@/lib/sql/questions";
import { compareResults, normValue, type ResultSet } from "@/lib/sql/grade";

const dbs: Record<string, PGlite> = {};
async function run(db: PGlite, sql: string): Promise<ResultSet> {
  await db.exec("begin");
  try { return await db.query(sql, [], { rowMode: "array" }) as unknown as ResultSet; } finally { await db.exec("rollback"); }
}

beforeAll(async () => {
  for (const s of SQL_SCHEMAS) { const db = new PGlite(); await db.exec(s.ddl + s.seed); dbs[s.slug] = db; }
}, 120_000);

describe("SQL lab bank", () => {
  it("50+ questions on known schemas, unique slugs, each with an indexing follow-up", () => {
    expect(SQL_QUESTIONS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(SQL_QUESTIONS.map((q) => q.slug)).size).toBe(SQL_QUESTIONS.length);
    for (const q of SQL_QUESTIONS) {
      expect(dbs[q.schema], q.slug).toBeDefined();
      expect(q.index.q.length > 10 && q.index.a.length > 10, q.slug).toBe(true);
      if (q.ordered) expect(/order by/i.test(q.reference.replace(/over \([^)]*\)/gi, "")), `${q.slug}: ordered but no ORDER BY`).toBe(true);
    }
  });
  it("every reference query runs, returns rows, and matches itself", async () => {
    for (const q of SQL_QUESTIONS) {
      const r = await run(dbs[q.schema], q.reference);
      expect(r.rows.length, `${q.slug} returned no rows`).toBeGreaterThan(0);
      expect(compareResults(r, r, Boolean(q.ordered)).ok).toBe(true);
    }
  }, 120_000);
  it("grading accepts a different correct query and rejects classic traps", async () => {
    const db = dbs.company;
    const ref = await run(db, SQL_QUESTIONS.find((q) => q.slug === "second-highest-salary")!.reference);
    expect(compareResults(await run(db, "select distinct salary as s from employees order by salary desc offset 1 limit 1"), ref, false).ok).toBe(true);
    expect(compareResults(await run(db, "select salary from employees order by salary desc offset 1 limit 1"), ref, false).ok).toBe(true); // ties: 180000 both ways
    const shop = dbs.shop;
    const nullRef = await run(shop, SQL_QUESTIONS.find((q) => q.slug === "city-null-trap")!.reference);
    expect(compareResults(await run(shop, "select name from customers where city <> 'Delhi'"), nullRef, false).ok).toBe(false); // misses the NULL city
    const third = await run(db, SQL_QUESTIONS.find((q) => q.slug === "nth-highest-dense")!.reference);
    expect(compareResults(await run(db, "select salary from employees order by salary desc offset 2 limit 1"), third, false).ok).toBe(false); // ignores ties
  });
  it("order matters only when the question says so", () => {
    const a: ResultSet = { fields: [{ name: "x" }], rows: [{ x: 1 }, { x: 2 }] };
    const b: ResultSet = { fields: [{ name: "y" }], rows: [{ y: 2 }, { y: 1 }] };
    expect(compareResults(a, b, false).ok).toBe(true);
    expect(compareResults(a, b, true).ok).toBe(false);
    expect(compareResults(a, { fields: [{ name: "a" }, { name: "b" }], rows: [] }, false).reason).toMatch(/column/);
  });
  it("normalises values", () => {
    expect(normValue("180000")).toBe("180000.00");
    expect(normValue(180000)).toBe("180000.00");
    expect(normValue(null)).toBe("∅NULL");
    expect(normValue(new Date("2024-01-05T00:00:00Z"))).toBe("2024-01-05");
  });
});
