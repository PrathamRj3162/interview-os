#!/usr/bin/env node
/**
 * Generates the server-only modules for AI-assisted repo rounds from challenges/ (v2 pack contract, see
 * docs/AI-ASSISTED-ROUND-v2.md §2):
 *  - src/lib/ai-round/packs.generated.ts  — per pack: meta, the candidate view (reference with every bug applied,
 *    minus runner files, + visible tests + README + TICKET), runner files (infrastructure, not editable), hidden
 *    tests and the bug→test map. Hidden tests and the map never reach the browser.
 *  - src/lib/ai-round/vendor.generated.ts — vendored pure-Python libraries (Flask, pytest) as pre-deflated zip
 *    entries for the Judge0 grader.
 * Also checks browser wheel SHA-256s and lints bug edits for tell-tale words. `--check` compares with the committed
 * output (vendored entries by path, CRC and size, since deflate bytes differ between zlib builds).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CH = path.join(ROOT, "challenges");
const OUT = path.join(ROOT, "src/lib/ai-round");
const check = process.argv.includes("--check");

const WHEELS = {
  "flask-3.1.3-py3-none-any.whl": "f4bcbefc124291925f1a26446da31a5178f9483862233b23c0c96a20701f670c",
  "werkzeug-3.1.9-py3-none-any.whl": "6392e50c78460ba618e5b21f08a71f59c99ce99cdc6cf6e3dd7e6ccca8754fab",
  "itsdangerous-2.2.0-py3-none-any.whl": "c6242fc49e35958c8b15141343aa660db5fc54d4f13a1db01a3f5891b98700ef",
  "blinker-1.9.0-py3-none-any.whl": "ba0efaa9080b619ff2f3459d1d500c57bddea4a6b424b60a91141db6fd2f08bc",
};
for (const [name, sha] of Object.entries(WHEELS)) {
  const got = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "public/py", name))).digest("hex");
  if (got !== sha) throw new Error(`public/py/${name}: checksum mismatch`);
}

const walk = (dir, base = dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (["__pycache__", ".DS_Store", "node_modules", "out"].includes(e.name) || e.name.endsWith(".class")) return [];
  return e.isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join("/")];
}).sort();
const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

/** Runner/infrastructure files per stack: shipped separately, never editable by the candidate. */
const RUNNER = { flask: (f) => f === "run_tests.py", node: (f) => f === "run_tests.js", java: (f) => f === "run.sh" || f.startsWith("runner/") };
const STACK_OF = { "python-flask": "flask", flask: "flask", python: "flask", node: "node", java: "java" };
const TELLTALE = /\b(bug|fix(ed|me)?|todo|hack|broken)\b/i;

const packs = {};
for (const slug of fs.readdirSync(CH).filter((d) => !d.startsWith("_") && fs.existsSync(path.join(CH, d, "meta.json"))).sort()) {
  const dir = path.join(CH, slug);
  const meta = JSON.parse(read(path.join(dir, "meta.json")));
  const bugs = JSON.parse(read(path.join(dir, "bugs.json")));
  const mapPath = path.join(dir, "map.json");
  if (!fs.existsSync(mapPath)) throw new Error(`${slug}: map.json missing — run python scripts/pack_map.py challenges/${slug}`);
  const map = JSON.parse(read(mapPath));
  const stack = STACK_OF[meta.stack];
  if (!stack) throw new Error(`${slug}: unknown stack ${meta.stack}`);
  const ref = Object.fromEntries(walk(path.join(dir, "reference")).map((f) => [f, read(path.join(dir, "reference", f))]));
  // Apply every planted bug (each anchor must occur exactly once) to get the candidate's starting code.
  const buggy = { ...ref };
  for (const b of bugs) {
    const t = buggy[b.file];
    if (t == null) throw new Error(`${slug}/${b.id}: file ${b.file} not in reference`);
    if (t.split(b.old).length !== 2) throw new Error(`${slug}/${b.id}: anchor must occur exactly once in ${b.file}`);
    if (TELLTALE.test(b.new.replace(b.old, ""))) throw new Error(`${slug}/${b.id}: the planted edit contains a tell-tale word`);
    buggy[b.file] = t.replace(b.old, b.new);
  }
  const candidate = {}, runner = {};
  for (const [f, c] of Object.entries(buggy)) (RUNNER[stack](f) ? runner : candidate)[f] = c;
  for (const f of walk(path.join(dir, "tests"))) {
    if (f.startsWith("hidden/")) continue;
    candidate[`tests/${f}`] = read(path.join(dir, "tests", f));
  }
  candidate["README.md"] = read(path.join(dir, "README.md"));
  candidate["TICKET.md"] = read(path.join(dir, "TICKET.md"));
  for (const f of Object.keys(candidate)) if (/hidden|bugs\.json|meta\.json|reference\//i.test(f)) throw new Error(`${slug}: candidate view must not contain ${f}`);
  for (const [f, c] of Object.entries(candidate)) if (/\b(FIX|BUG):/.test(c)) throw new Error(`${slug}: candidate file ${f} contains a solution comment`);
  // Official-grader copy of the runner: the results marker becomes a one-time nonce read from stdin before any
  // candidate code loads, written through a handle captured first — so app code can't print a fake results line.
  const swap = (text, from, to, file) => { if (text.split(from).length !== 2) throw new Error(`${slug}: ${file} — expected exactly one ${JSON.stringify(from)}`); return text.replace(from, to); };
  const grader = { ...runner };
  if (stack === "node") {
    let t = swap(grader["run_tests.js"], 'console.log("@@RESULTS@@" + JSON.stringify({ results }));', '__w(1, "\\n" + __M + __J({ results }) + "@@END@@\\n");', "run_tests.js");
    grader["run_tests.js"] = 'const __w = require("fs").writeSync, __J = JSON.stringify, __M = "@@" + require("fs").readFileSync(0, "utf8").trim() + "@@";\n' + t;
  } else if (stack === "java") {
    let t = swap(grader["runner/TestRunner.java"], 'System.out.println("@@RESULTS@@" + json.append("]}"));', '__out.println("\\n@@" + __m + "@@" + json.append("]}") + "@@END@@"); __out.flush();', "TestRunner.java");
    t = swap(t, "public static void main(String[] args) throws Exception {", "public static void main(String[] args) throws Exception {\n        final String __m = new java.io.BufferedReader(new java.io.InputStreamReader(System.in)).readLine().trim();\n        final java.io.PrintStream __out = new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true);", "TestRunner.java");
    grader["runner/TestRunner.java"] = t;
  }
  const hidden = Object.fromEntries(walk(path.join(dir, "tests", "hidden")).map((f) => [`tests/hidden/${f}`, read(path.join(dir, "tests", "hidden", f))]));
  packs[slug] = {
    meta: {
      slug, title: meta.title, stack, minutes: meta.minutes ?? 60,
      visibleTests: map.tests.visible.length, hiddenTests: map.tests.hidden.length,
      scoring: { visibleWeight: 0.6, hiddenWeight: 0.3, processWeight: 0.1, partialCredit: true },
      bugs: bugs.map((b) => ({ id: b.id, kind: b.symptom, inTicket: b.inTicket !== false })),
    },
    candidate, runner, grader, hidden, map: map.bugs, tests: map.tests,
    // Server-only: the correct lines each planted bug replaced. The hint filter blocks replies that contain them.
    fixes: [...new Set(bugs.flatMap((b) => b.old.split("\n").map((l) => l.trim())).filter((l) => l.replace(/\s/g, "").length >= 12 && !bugs.some((b) => b.new.includes(l)) && !Object.values(candidate).some((c) => c.includes(l))))],
  };
}

const banner = "// GENERATED by scripts/build-packs.mjs — do not edit. Server-only: contains hidden tests.\n";
const packsTs = `${banner}import "server-only";\nimport type { PackData } from "./types";\n\nexport const PACKS: Record<string, PackData> = ${JSON.stringify(packs, null, 1)};\n`;

const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const site = path.join(CH, "_vendor/site");
const entries = walk(site).map((f) => {
  const data = fs.readFileSync(path.join(site, f));
  return [`vendor/${f}`, crc32(data), data.length, zlib.deflateRawSync(data, { level: 9 }).toString("base64")];
});
const vendorTs = `${banner}import "server-only";\n\n/** [path, crc32, size, raw-deflate base64] for each vendored file. */\nexport const VENDOR_ENTRIES: [string, number, number, string][] = ${JSON.stringify(entries)};\n`;

const outputs = { "packs.generated.ts": packsTs, "vendor.generated.ts": vendorTs };
fs.mkdirSync(OUT, { recursive: true });
let stale = false;
for (const [name, content] of Object.entries(outputs)) {
  const p = path.join(OUT, name);
  if (check) {
    const cur = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
    const same = name === "vendor.generated.ts"
      ? (() => { try { const m = /= (\[.*\]);\n$/s.exec(cur); const old = JSON.parse(m[1]); return JSON.stringify(old.map((e) => e.slice(0, 3))) === JSON.stringify(entries.map((e) => e.slice(0, 3))); } catch { return false; } })()
      : cur === content;
    if (!same) { console.error(`${name} is out of date — run node scripts/build-packs.mjs`); stale = true; }
  } else fs.writeFileSync(p, content);
}
if (stale) process.exit(1);
console.log(`${check ? "checked" : "wrote"} ${Object.keys(packs).length} pack(s) [${Object.values(packs).map((p) => `${p.meta.slug}:${p.meta.stack}`).join(", ")}], ${entries.length} vendored files`);
