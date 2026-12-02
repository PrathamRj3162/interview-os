import "server-only";
import zlib from "node:zlib";
import { randomBytes } from "node:crypto";
import { PACKS } from "./packs.generated";
import { VENDOR_ENTRIES } from "./vendor.generated";
import type { PackData, PackView } from "./types";

/**
 * Official grading for repo rounds on the free Judge0 (multi-file, Python 3.12): the candidate's app/ files plus the
 * pack's ORIGINAL visible tests, conftest and hidden tests, with vendored Flask + pytest. Results come back through
 * our pytest plugin, which reads a one-time nonce and deletes it before any candidate code is imported.
 */
export const getPack = (slug: string): PackData | null => PACKS[slug] ?? null;
export const packSlugs = () => Object.keys(PACKS);

export function packView(slug: string): PackView | null {
  const p = PACKS[slug];
  if (!p) return null;
  return { slug, title: p.meta.title, minutes: p.meta.minutes, files: p.candidate, readme: p.candidate["README.md"] ?? "", ticket: p.candidate["TICKET.md"] ?? "", visibleTests: p.meta.visibleTests, hiddenTests: p.meta.hiddenTests };
}

/** Only app code counts: tests, conftest, README and anything outside app/ always come from the pack. */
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

export function buildGradeZip(pack: PackData, files: Record<string, string>, nonce: string): Buffer {
  const own: Entry[] = [];
  for (const [p, c] of Object.entries(files)) if (p.startsWith("app/") && p.endsWith(".py")) own.push(entry(p, c));
  for (const [p, c] of Object.entries(pack.candidate)) if (p.startsWith("tests/")) own.push(entry(p, c));
  for (const [p, c] of Object.entries(pack.hidden)) own.push(entry(p, c));
  own.push(entry("_grader.py", GRADER_PLUGIN), entry("_nonce.txt", nonce));
  own.push(entry("compile", "#!/bin/bash\ntrue\n", 0o100755));
  // pytest's own output is dropped; only our plugin's nonce-tagged line (written straight to fd 1) survives.
  own.push(entry("run", [
    "#!/bin/bash",
    "source /usr/local/bin/conda_init && conda activate python3.12.5",
    "export PYTHONPATH=$PWD/vendor:$PWD PYTHONDONTWRITEBYTECODE=1 PYTHONHASHSEED=0",
    "timeout 25 python3 -m pytest -q -p no:cacheprovider -p _grader --tb=no tests 2>/dev/null | grep -a '^@@'; true",
  ].join("\n") + "\n", 0o100755));
  return zipEntries([...vendorEntries(), ...own]);
}

export type GradeResult =
  | { status: "ok"; visible: { passed: number; total: number; failing: string[] }; hidden: { passed: number; total: number }; perTest: Record<string, boolean>; timeS: number | null }
  | { status: "unavailable"; message: string };

export function parseGrade(stdout: string, nonce: string, pack: PackData): Record<string, boolean> | null {
  const m = new RegExp(`@@${nonce}@@(.*?)@@END@@`).exec(stdout);
  if (!m) return null;
  try {
    const r = JSON.parse(m[1]) as Record<string, unknown>;
    // Only test ids from the pack's own test files can count.
    const known = (k: string) => k.startsWith("tests/") && (k.split("::")[0] in pack.candidate || k.split("::")[0] in pack.hidden);
    return r && typeof r === "object" ? Object.fromEntries(Object.entries(r).filter(([k, v]) => known(k) && typeof v === "boolean")) as Record<string, boolean> : null;
  } catch { return null; }
}

export function summarise(pack: PackData, perTest: Record<string, boolean>) {
  const vis = Object.entries(perTest).filter(([k]) => k.includes("test_visible"));
  const hid = Object.entries(perTest).filter(([k]) => !k.includes("test_visible"));
  // A test that never reported (import error, timeout) counts as failed: totals come from the pack, not the run.
  const visTotal = Math.max(pack.meta.visibleTests, vis.length), hidTotal = Math.max(pack.meta.hiddenTests, hid.length);
  return {
    visible: { passed: vis.filter(([, ok]) => ok).length, total: visTotal, failing: vis.filter(([, ok]) => !ok).map(([k]) => k) },
    hidden: { passed: hid.filter(([, ok]) => ok).length, total: hidTotal },
  };
}

export async function gradeOnJudge0(slug: string, files: Record<string, string>): Promise<GradeResult> {
  const pack = PACKS[slug];
  if (!pack) return { status: "unavailable", message: "Unknown challenge." };
  const nonce = randomBytes(12).toString("hex");
  const zip = buildGradeZip(pack, files, nonce).toString("base64");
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
      const perTest = parseGrade(stdout, nonce, pack) ?? {};
      const s = summarise(pack, perTest);
      return { status: "ok", ...s, perTest, timeS: sub.time ? Number(sub.time) : null };
    } catch { /* keep polling */ }
  }
  return { status: "unavailable", message: "The code judge took too long. Your work is saved — try Submit again." };
}
