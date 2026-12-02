import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PREDICT, predictProgram, normPredict } from "@/lib/learn/predict";

const has = (cmd: string, args: string[]) => { try { execFileSync(cmd, args, { stdio: "ignore" }); return true; } catch { return false; } };
const dir = mkdtempSync(join(tmpdir(), "predict-test-"));
const shim = join(dir, "shim");
mkdirSync(join(shim, "bits"), { recursive: true });
writeFileSync(join(shim, "bits", "stdc++.h"), ["iostream", "string", "vector", "map", "set", "unordered_map", "queue", "memory", "algorithm", "climits", "sstream"].map((h) => `#include <${h}>`).join("\n"));

describe("predict-the-output bank", () => {
  it("100 snippets, 25 per language, unique ids, explanations", () => {
    expect(PREDICT).toHaveLength(100);
    expect(new Set(PREDICT.map((p) => p.id)).size).toBe(100);
    for (const l of ["java", "javascript", "python", "cpp"]) expect(PREDICT.filter((p) => p.lang === l)).toHaveLength(25);
    for (const p of PREDICT) expect(p.why.length, p.id).toBeGreaterThan(20);
  });
  const run = (lang: string, ok: boolean, exec: (f: string) => string) =>
    it.skipIf(!ok)(`every ${lang} snippet prints exactly its stated output`, { timeout: 180_000 }, () => {
      for (const p of PREDICT.filter((x) => x.lang === lang)) expect(normPredict(exec(predictProgram(p))), p.id).toBe(normPredict(p.output));
    });
  run("javascript", has("node", ["--version"]), (src) => { const f = join(dir, `${Math.random()}.js`); writeFileSync(f, src); return spawnSync("node", [f]).stdout.toString(); });
  run("python", has("python3", ["--version"]), (src) => { const f = join(dir, `${Math.random()}.py`); writeFileSync(f, src); return spawnSync("python3", [f]).stdout.toString(); });
  const cxx = has("g++", ["--version"]) ? "g++" : has("clang++", ["--version"]) ? "clang++" : null;
  run("cpp", Boolean(cxx), (src) => { const f = join(dir, `${Math.random()}.cpp`).replace(/0\./, "c"); writeFileSync(f, src); const exe = f + ".out"; spawnSync(cxx!, ["-std=c++17", "-I", shim, "-o", exe, f]); return spawnSync(exe).stdout.toString(); });
  run("java", has("javac", ["-version"]), (src) => { const d = mkdtempSync(join(dir, "j-")); writeFileSync(join(d, "Main.java"), src); spawnSync("javac", ["-d", d, join(d, "Main.java")]); return spawnSync("java", ["-cp", d, "Main"]).stdout.toString(); });
});
