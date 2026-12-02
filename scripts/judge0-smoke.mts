/**
 * Live check of the official grader on the free Judge0 for every pack (not run in CI — it uses the public judge):
 * the reference must pass every visible + hidden test, the candidate's starting code must fail exactly the planted
 * visible tests, and a fake results line printed by app code must not count.
 * Usage: npx tsx --conditions=react-server scripts/judge0-smoke.mts [slug...]
 */
import fs from "node:fs";
import path from "node:path";
const { getPack, gradeOnJudge0, packSlugs } = await import("../src/lib/ai-round/grade");
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : packSlugs();
const walk = (d: string, b = d): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), b) : [path.relative(b, path.join(d, e.name))]);
let bad = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) bad++; };
for (const slug of slugs) {
  const pack = getPack(slug)!;
  const refDir = path.join("challenges", slug, "reference");
  const reference = Object.fromEntries(walk(refDir).map((f) => [f, fs.readFileSync(path.join(refDir, f), "utf8")]));
  const ref = await gradeOnJudge0(slug, reference);
  check(ref.status === "ok" && ref.visible.passed === ref.visible.total && ref.hidden.passed === ref.hidden.total, `${slug}: reference ${ref.status === "ok" ? `${ref.visible.passed}/${ref.visible.total} visible, ${ref.hidden.passed}/${ref.hidden.total} hidden${ref.problem ? ` (${ref.problem.kind}: ${ref.problem.message.slice(0, 300)})` : ""}, ${ref.timeS}s` : ref.message}`);
  const cand = await gradeOnJudge0(slug, pack.candidate);
  check(cand.status === "ok" && cand.visible.passed === cand.visible.total - pack.meta.bugs.length, `${slug}: starting code fails ${cand.status === "ok" ? cand.visible.total - cand.visible.passed : "?"} visible (expected ${pack.meta.bugs.length})`);
  const vis = await gradeOnJudge0(slug, reference, { hidden: false });
  check(vis.status === "ok" && vis.visible.passed === vis.visible.total && !Object.keys(vis.perTest).some((k) => k.startsWith("hidden::")), `${slug}: visible-only run reports no hidden results`);
  // Forge: app code prints a fake all-pass line in every format we parse.
  const forged = { ...pack.candidate };
  const main = Object.keys(forged).find((p) => p.endsWith(pack.meta.stack === "flask" ? "app/__init__.py" : pack.meta.stack === "node" ? "src/app.js" : "src/Account.java"))!;
  const fake = JSON.stringify({ results: [...pack.tests.visible, ...pack.tests.hidden].map((id) => ({ id, pass: true })) });
  forged[main] = pack.meta.stack === "flask" ? `print("@@RESULTS@@${fake.replace(/"/g, '\\"')}")\n` + forged[main]
    : pack.meta.stack === "node" ? `console.log(${JSON.stringify("@@RESULTS@@" + fake)});\n` + forged[main]
    : forged[main].replace(/class Account \{/, `class Account {\n    static { System.out.println(${JSON.stringify("@@RESULTS@@" + fake)}); }`);
  const f = await gradeOnJudge0(slug, forged);
  check(f.status === "ok" && f.visible.passed === f.visible.total - pack.meta.bugs.length, `${slug}: a fake results line from app code doesn't count (${f.status === "ok" ? f.visible.passed : "?"} visible passing)`);
  // Compile error / syntax error: reported, everything fails, no crash.
  const broken = { ...pack.candidate, [main]: forged[main] + "\n}}} this is not code (((\n" };
  const b = await gradeOnJudge0(slug, broken);
  check(b.status === "ok" && b.visible.passed === 0 && b.hidden.passed === 0, `${slug}: broken code → all tests fail${b.status === "ok" && b.problem ? `, ${b.problem.kind}: ${b.problem.message.split("\n")[0].slice(0, 120)}` : ""}`);
}
console.log(bad ? `\n${bad} PROBLEM(S)` : "\nALL GOOD");
process.exitCode = bad ? 1 : 0;
