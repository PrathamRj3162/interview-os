import "server-only";
import zlib from "node:zlib";
import { randomBytes } from "node:crypto";
import { PACKS } from "./packs.generated";
import { VENDOR_ENTRIES } from "./vendor.generated";
import { canonicalTestId, STACKS, type PackData, type PackView } from "./types";

/**
 * Official grading for repo rounds on the free Judge0 (multi-file mode): the candidate's app code plus the pack's
 * ORIGINAL runner, visible tests and hidden tests (anything the candidate changed there is restored).
 *  - Flask: Python 3.12 + vendored Flask/pytest; results come from our pytest plugin, which reads a one-time nonce and
 *    deletes it before any candidate code is imported.
 *  - Node 22 / Java 17: the pack's runner, rewritten at build time to read a one-time nonce from stdin before any
 *    candidate code loads and to write the results line through a handle captured first.
 * App code printing a fake results line can't know the nonce, so it never matches.
 */
export const getPack = (slug: string): PackData | null => PACKS[slug] ?? null;
export const packSlugs = () => Object.keys(PACKS);

export function packView(slug: string): PackView | null {
  const p = PACKS[slug];
  if (!p) return null;
  return { slug, title: p.meta.title, stack: p.meta.stack, minutes: p.meta.minutes, files: p.candidate, readme: p.candidate["README.md"] ?? "", ticket: p.candidate["TICKET.md"] ?? "", visibleTests: p.meta.visibleTests, hiddenTests: p.meta.hiddenTests };
}

/** Only app code counts: tests, runner, README and anything outside the stack's source folder always come from the pack. */
export const LIMITS = { files: 40, bytes: 300_000, perFile: 200_000 };
export function sanitiseFiles(files: Record<string, string>): { ok: true; files: Record<string, string> } | { ok: false; error: string } {
  const entries = Object.entries(files ?? {});
  if (entries.length > LIMITS.files) return { ok: false, error: `Too many files (limit ${LIMITS.files}).` };
  let total = 0;
  const out: Record<string, string> = {};
  for (const [p, c] of entries) {
    if (typeof c !== "string" || !/^[A-Za-z0-9_./-]{1,120}$/.test(p) || p.includes("..") || p.startsWith("/")) return { ok: false, error: `Bad file path: ${p}` };
    const clean = c.replace(/\u0000/g, "");
    if (clean.length > LIMITS.perFile) return { ok: false, error: `${p} is too large (limit ${LIMITS.perFile / 1000} KB).` };
    total += clean.length;
    out[p] = clean;
  }
  if (total > LIMITS.bytes) return { ok: false, error: `Files are too large in total (limit ${LIMITS.bytes / 1000} KB).` };
  return { ok: true, files: out };
}

/** Files the candidate changed in tests/ or conftest (the ticket says not to). */
export function modifiedTests(pack: PackData, files: Record<string, string>): string[] {
  return Object.keys(pack.candidate).filter((p) => p.startsWith("tests/") && files[p] !== undefined && files[p] !== pack.candidate[p]);
}

// ── zip with raw-deflate entries (vendored entries are pre-deflated at build time) ──
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
type Entry = { name: string; crc: number; size: number; data: Buffer; mode?: number };
const entry = (name: string, text: string, mode = 0o100644): Entry => { const raw = Buffer.from(text, "utf8"); return { name, crc: crc32(raw), size: raw.length, data: zlib.deflateRawSync(raw, { level: 6 }), mode }; };
let vendorCache: Entry[] | null = null;
const vendorEntries = () => (vendorCache ??= VENDOR_ENTRIES.map(([name, crc, size, b64]) => ({ name, crc, size, data: Buffer.from(b64, "base64") })));

export function zipEntries(entries: Entry[]): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(e.crc, 14); lh.writeUInt32LE(e.data.length, 18); lh.writeUInt32LE(e.size, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    const local = Buffer.concat([lh, name, e.data]);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(0x0314, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(e.crc, 16); ch.writeUInt32LE(e.data.length, 20); ch.writeUInt32LE(e.size, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32); ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(((e.mode ?? 0o100644) << 16) >>> 0, 38); ch.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([ch, name]));
    locals.push(local); offset += local.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

const GRADER_PLUGIN = `import json, os
_p = os.path.join(os.path.dirname(__file__), "_nonce.txt")
with open(_p) as f: NONCE = f.read().strip()
os.remove(_p)
_RESULTS = {}
def pytest_runtest_logreport(report):
    if report.when == "call" or (report.when == "setup" and report.outcome != "passed"):
        _RESULTS[report.nodeid] = report.outcome == "passed"
def pytest_sessionfinish(session, exitstatus):
    os.write(1, ("\\n@@" + NONCE + "@@" + json.dumps(_RESULTS) + "@@END@@\\n").encode())
`;

/** App files the candidate may change (and add): .py under app/ for Flask, .js or .java under src/ otherwise. */
export function appFiles(pack: PackData, files: Record<string, string>): Record<string, string> {
  const st = STACKS[pack.meta.stack];
  return Object.fromEntries(Object.entries(files).filter(([p]) => p.startsWith(st.editable) && p.endsWith(st.ext)));
}

const JUDGE_TIMEOUT_S = 25;
export function buildGradeZip(pack: PackData, files: Record<string, string>, nonce: string, opts: { hidden?: boolean } = {}): Buffer {
  const withHidden = opts.hidden !== false;
  const own: Entry[] = [];
  for (const [p, c] of Object.entries(appFiles(pack, files))) own.push(entry(p, c));
  for (const [p, c] of Object.entries(pack.candidate)) if (p.startsWith("tests/")) own.push(entry(p, c));
  if (withHidden) for (const [p, c] of Object.entries(pack.hidden)) own.push(entry(p, c));
  own.push(entry("_nonce.txt", nonce), entry("compile", "#!/bin/bash\ntrue\n", 0o100755));
  // Nonce: read into an unexported shell variable and deleted before any candidate code runs.
  const head = ["#!/bin/bash", "N=$(cat _nonce.txt); rm -f _nonce.txt", "export TZ=UTC LANG=C.UTF-8"];
  // If the runner never printed a results line, report why (crash, compile error, time limit) under the nonce.
  const tail = [
    "code=${PIPESTATUS[0]}",
    `if ! grep -q "^@@$N@@" out.txt; then if [ "$code" = 124 ]; then echo "@@$N@@KILLED@@${JUDGE_TIMEOUT_S}@@END@@"; else echo "@@$N@@ERROR@@$(tail -c 3000 err.txt | base64 -w0)@@END@@"; fi; fi`,
    `grep -a "^@@$N@@" out.txt; true`,
  ];
  if (pack.meta.stack === "flask") {
    own.push(entry("_grader.py", GRADER_PLUGIN));
    own.push(entry("run", [
      "#!/bin/bash",
      "source /usr/local/bin/conda_init && conda activate python3.12.5",
      "export PYTHONPATH=$PWD/vendor:$PWD PYTHONDONTWRITEBYTECODE=1 PYTHONHASHSEED=0 TZ=UTC",
      // pytest's own output is dropped; only our plugin's nonce-tagged line (written straight to fd 1) survives.
      `timeout ${JUDGE_TIMEOUT_S} python3 -m pytest -q -p no:cacheprovider -p _grader --tb=no tests 2>/dev/null | grep -a '^@@'; true`,
    ].join("\n") + "\n", 0o100755));
    return zipEntries([...vendorEntries(), ...own]);
  }
  for (const [p, c] of Object.entries(pack.grader)) if (!p.endsWith(".sh")) own.push(entry(p, c));
  if (pack.meta.stack === "node") {
    own.push(entry("run", [
      ...head,
      "source /usr/local/bin/conda_init >/dev/null 2>&1 && conda activate nodejs22.08.0 >/dev/null 2>&1",
      `echo "$N" | QUIET=1 timeout ${JUDGE_TIMEOUT_S} node run_tests.js > out.txt 2> err.txt`,
      ...tail,
    ].join("\n") + "\n", 0o100755));
  } else {
    const J = "/usr/local/jdk17/bin";
    own.push(entry("run", [
      ...head,
      "mkdir -p out",
      `if ! ${J}/javac -encoding UTF-8 -nowarn -d out $(find src runner tests -name '*.java') 2> err.txt; then echo "@@$N@@COMPILE@@$(head -c 4000 err.txt | base64 -w0)@@END@@"; exit 0; fi`,
      `echo "$N" | timeout ${JUDGE_TIMEOUT_S} ${J}/java -Duser.timezone=UTC -Dfile.encoding=UTF-8 -Xss16m -cp out TestRunner > out.txt 2> err.txt`,
      ...tail,
    ].join("\n") + "\n", 0o100755));
  }
  return zipEntries(own);
}

export type GradeProblem = { kind: "compile" | "crash" | "killed"; message: string };
export type GradeResult =
  | { status: "ok"; visible: { passed: number; total: number; failing: string[] }; hidden: { passed: number; total: number }; perTest: Record<string, boolean>; timeS: number | null; problem?: GradeProblem }
  | { status: "unavailable"; message: string };

const b64 = (s: string) => { try { return Buffer.from(s, "base64").toString("utf8"); } catch { return ""; } };

/** Results keyed by canonical id ("visible::name" / "hidden::name"); only ids the pack itself defines can count. */
export function parseGrade(stdout: string, nonce: string, pack: PackData): { perTest: Record<string, boolean>; problem?: GradeProblem } | null {
  const lines = [...stdout.matchAll(new RegExp(`@@${nonce}@@(.*?)@@END@@`, "g"))].map((m) => m[1]);
  if (!lines.length) return null;
  const known = new Set([...pack.tests.visible, ...pack.tests.hidden]);
  const perTest: Record<string, boolean> = {};
  let problem: GradeProblem | undefined;
  for (const l of lines) {
    if (l.startsWith("COMPILE@@")) { problem = { kind: "compile", message: b64(l.slice(9)).replace(/\/box\//g, "").slice(0, 4000) }; continue; }
    if (l.startsWith("ERROR@@")) { problem = { kind: "crash", message: b64(l.slice(7)).replace(/\/box\//g, "").slice(-3000) }; continue; }
    if (l.startsWith("KILLED@@")) { problem = { kind: "killed", message: `Process killed after ${l.slice(8)} s (an infinite loop, a deadlock or a thread that never stops).` }; continue; }
    let r: unknown;
    try { r = JSON.parse(l); } catch { continue; }
    // Flask plugin: {nodeid: bool}; Node/Java runners: {results: [{id, pass}]}.
    const pairs: [string, unknown][] = r && typeof r === "object" && Array.isArray((r as { results?: unknown }).results)
      ? ((r as { results: { id?: unknown; pass?: unknown }[] }).results).map((x) => [String(x?.id ?? ""), x?.pass])
      : r && typeof r === "object" ? Object.entries(r as Record<string, unknown>) : [];
    for (const [k, v] of pairs) { const id = canonicalTestId(k); if (known.has(id) && typeof v === "boolean") perTest[id] = v; }
  }
  return { perTest, problem };
}

export function summarise(pack: PackData, perTest: Record<string, boolean>) {
  // A test that never reported (compile error, crash, timeout) counts as failed: totals come from the pack, not the run.
  const vis = pack.tests.visible, hid = pack.tests.hidden;
  return {
    visible: { passed: vis.filter((k) => perTest[k] === true).length, total: vis.length, failing: vis.filter((k) => perTest[k] !== true) },
    hidden: { passed: hid.filter((k) => perTest[k] === true).length, total: hid.length },
  };
}

/** Official grade (visible + hidden), or with `hidden: false` a server-side "Run visible tests" for Node/Java packs. */
export async function gradeOnJudge0(slug: string, files: Record<string, string>, opts: { hidden?: boolean } = {}): Promise<GradeResult> {
  const pack = PACKS[slug];
  if (!pack) return { status: "unavailable", message: "Unknown challenge." };
  const nonce = randomBytes(12).toString("hex");
  const zip = buildGradeZip(pack, files, nonce, opts).toString("base64");
  const base = (process.env.JUDGE0_URL || "https://ce.judge0.com").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.JUDGE0_AUTH_TOKEN) headers["X-Auth-Token"] = process.env.JUDGE0_AUTH_TOKEN;
  let token: string | undefined;
  try {
    const res = await fetch(`${base}/submissions?base64_encoded=true`, { method: "POST", headers, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ language_id: Number(process.env.JUDGE0_MULTIFILE_ID || 89), additional_files: zip, cpu_time_limit: 20, wall_time_limit: 30, memory_limit: 512000 }) });
    if (res.status === 429) return { status: "unavailable", message: "The free code judge is rate-limiting right now. Your work is saved — try Submit again in a minute." };
    if (!res.ok) return { status: "unavailable", message: `The code judge returned HTTP ${res.status}. Your work is saved — try again shortly.` };
    token = ((await res.json()) as { token?: string }).token;
  } catch { return { status: "unavailable", message: "Couldn't reach the code judge. Your work is saved — try again shortly." }; }
  if (!token) return { status: "unavailable", message: "The code judge didn't accept the submission." };
  const deadline = Date.now() + 50_000;
  let delay = 1200;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.4, 3000);
    try {
      const res = await fetch(`${base}/submissions/${token}?base64_encoded=true&fields=status,stdout,time`, { headers, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) continue;
      const sub = (await res.json()) as { status?: { id: number }; stdout?: string | null; time?: string | null };
      const id = sub.status?.id ?? 0;
      if (id === 1 || id === 2) continue;
      const stdout = sub.stdout ? Buffer.from(sub.stdout, "base64").toString("utf8") : "";
      const parsed = parseGrade(stdout, nonce, pack);
      if (!parsed && (id === 13 || id === 14)) return { status: "unavailable", message: "The code judge had an internal error. Your work is saved — try again." };
      const perTest = parsed?.perTest ?? {};
      const s = summarise(pack, perTest);
      return { status: "ok", ...s, perTest, timeS: sub.time ? Number(sub.time) : null, ...(parsed?.problem ? { problem: parsed.problem } : {}) };
    } catch { /* keep polling */ }
  }
  return { status: "unavailable", message: "The code judge took too long. Your work is saved — try Submit again." };
}
