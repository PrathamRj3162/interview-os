/**
 * Runs every predict-the-output snippet and checks the stated output. JS (node), Python (python3) and C++ (g++/clang++)
 * run locally; Java runs locally if a JDK exists, otherwise as one Judge0 multi-file submission.
 *   npx tsx --conditions=react-server scripts/predict-verify.mts
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PREDICT, predictProgram, normPredict, type PredictItem } from "../src/lib/learn/predict";
import { runProject } from "../src/lib/mc/runner";

const dir = mkdtempSync(join(tmpdir(), "predict-"));
const has = (cmd: string, args: string[]) => { try { execFileSync(cmd, args, { stdio: "ignore" }); return true; } catch { return false; } };
const outputs = new Map<string, string>();
const cxx = has("g++", ["--version"]) ? "g++" : "clang++";
// macOS clang has no <bits/stdc++.h> (a GCC header): provide a small shim, as the DSA harness tests do.
const shim = join(dir, "shim"); execFileSync("mkdir", ["-p", join(shim, "bits")]);
writeFileSync(join(shim, "bits", "stdc++.h"), ["iostream", "string", "vector", "map", "set", "unordered_map", "queue", "memory", "algorithm", "climits", "sstream"].map((h) => `#include <${h}>`).join("\n") + "\n");

for (const p of PREDICT.filter((x) => x.lang !== "java")) {
  const f = join(dir, `${p.id}.${p.lang === "javascript" ? "js" : p.lang === "python" ? "py" : "cpp"}`);
  writeFileSync(f, predictProgram(p));
  let r;
  if (p.lang === "javascript") r = spawnSync("node", [f]);
  else if (p.lang === "python") r = spawnSync("python3", [f]);
  else { const exe = f.replace(/\.cpp$/, ""); const c = spawnSync(cxx, ["-std=c++17", "-O0", "-I", shim, "-o", exe, f]); if (c.status !== 0) { console.error(`✗ ${p.id} compile:\n${c.stderr}`); continue; } r = spawnSync(exe); }
  outputs.set(p.id, r.stdout.toString() + (r.status !== 0 ? `\n[exit ${r.status}] ${r.stderr}` : ""));
}

const java = PREDICT.filter((x) => x.lang === "java");
if (has("javac", ["-version"])) {
  for (const p of java) {
    const d = mkdtempSync(join(dir, `${p.id}-`)); writeFileSync(join(d, "Main.java"), predictProgram(p));
    const c = spawnSync("javac", ["-d", d, join(d, "Main.java")]); if (c.status !== 0) { console.error(`✗ ${p.id} compile:\n${c.stderr}`); continue; }
    outputs.set(p.id, spawnSync("java", ["-cp", d, "Main"]).stdout.toString());
  }
} else {
  // One Judge0 submission: each snippet is its own class; Main runs them all with markers.
  const files: Record<string, string> = {};
  java.forEach((p, i) => { files[`S${i}.java`] = predictProgram(p, `S${i}`); });
  files["Main.java"] = `public class Main { public static void main(String[] a) throws Exception {\n${java.map((_, i) => `System.out.println("@@S${i}"); S${i}.main(a);`).join("\n")}\nSystem.out.println("@@END"); } }\n`;
  const r = await runProject("java", files, [""], { deadlineMs: 90_000 });
  if (r.status !== "ok") { console.error("✗ java via Judge0:", r.message); process.exit(1); }
  const out = r.outputs[0].stdout;
  java.forEach((p, i) => { const a = out.indexOf(`@@S${i}\n`) + `@@S${i}\n`.length; const b = out.indexOf(i + 1 < java.length ? `@@S${i + 1}\n` : "@@END"); outputs.set(p.id, out.slice(a, b)); });
}

let bad = 0;
for (const p of PREDICT as PredictItem[]) {
  const got = outputs.get(p.id);
  if (got === undefined) { console.error(`✗ ${p.id}: not run`); bad++; continue; }
  if (normPredict(got) !== normPredict(p.output)) { console.error(`✗ ${p.id} ${p.title}\n  expected: ${JSON.stringify(p.output)}\n  got:      ${JSON.stringify(normPredict(got))}`); bad++; }
}
console.log(`${PREDICT.length - bad}/${PREDICT.length} outputs verified`);
if (bad) process.exit(1);
