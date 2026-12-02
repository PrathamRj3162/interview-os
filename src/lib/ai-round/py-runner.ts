"use client";

import { PYODIDE_VERSION } from "@/lib/dsa/browser-runner";

/**
 * In-browser pytest runner for repo rounds (feedback runs on the VISIBLE tests only). Pyodide runs in a dedicated
 * Blob Web Worker; Flask, Werkzeug, itsdangerous and Blinker are installed from our own origin (/py/*.whl, deps off),
 * everything else ships with Pyodide. Each run writes the files to a fresh directory and drops cached app/test
 * modules first, so earlier runs can't leak state. A run that exceeds the time limit terminates the worker.
 */
const BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const WHEELS = ["flask-3.1.3-py3-none-any.whl", "werkzeug-3.1.9-py3-none-any.whl", "itsdangerous-2.2.0-py3-none-any.whl", "blinker-1.9.0-py3-none-any.whl"];

const WORKER = (origin: string) => `
importScripts("${BASE}pyodide.js");
const ready = (async () => {
  const py = await loadPyodide({ indexURL: "${BASE}" });
  await py.loadPackage(["micropip", "pytest", "jinja2", "markupsafe", "click"]);
  const mp = py.pyimport("micropip");
  await mp.install(${JSON.stringify(WHEELS.map((w) => `${origin}/py/${w}`))}, { deps: false });
  self.postMessage({ type: "ready" });
  return py;
})().catch((e) => { self.postMessage({ type: "load_error", message: String(e) }); throw e; });
let n = 0;
self.onmessage = async (e) => {
  const py = await ready;
  const { files, select } = e.data;
  const dir = "/work" + (++n);
  for (const [p, c] of Object.entries(files)) {
    const full = dir + "/" + p;
    py.FS.mkdirTree(full.slice(0, full.lastIndexOf("/")));
    py.FS.writeFile(full, c);
  }
  const ns = py.globals.get("dict")();
  ns.set("WORK", dir); ns.set("SELECT", py.toPy(select || []));
  const t0 = performance.now();
  try {
    const out = py.runPython(\`
import sys, io, os, json, importlib
for name in list(sys.modules):
    if name == "app" or name.startswith("app.") or name == "conftest" or name.startswith("tests") or name.startswith("test_"):
        del sys.modules[name]
sys.path = [p for p in sys.path if not p.startswith("/work")]
sys.path.insert(0, WORK)
os.chdir(WORK)
importlib.invalidate_caches()
import pytest
class _Rec:
    def __init__(self): self.r = {}
    def pytest_runtest_logreport(self, report):
        if report.when == "call" or (report.when == "setup" and report.outcome != "passed"):
            self.r[report.nodeid] = report.outcome == "passed"
rec = _Rec()
buf = io.StringIO(); _o, _e = sys.stdout, sys.stderr; sys.stdout = sys.stderr = buf
try:
    code = pytest.main(["-q", "-p", "no:cacheprovider", "--tb=short", "-W", "ignore::DeprecationWarning", *(list(SELECT) or ["tests"])], plugins=[rec])
finally:
    sys.stdout, sys.stderr = _o, _e
text = buf.getvalue()
json.dumps({"code": int(code), "results": rec.r, "output": text[-60000:]})
\`, { globals: ns });
    self.postMessage({ type: "result", ...JSON.parse(out), ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ type: "result", code: 3, results: {}, output: String(err.message || err).slice(-4000), ms: Math.round(performance.now() - t0) });
  } finally { ns.destroy(); }
};
`;

export type PyRunResult = { status: "ok" | "timeout" | "unavailable"; results: Record<string, boolean>; output: string; ms: number };

let worker: Worker | null = null;
let readyPromise: Promise<void> | null = null;

function boot(): Promise<void> {
  if (readyPromise) return readyPromise;
  const url = URL.createObjectURL(new Blob([WORKER(location.origin)], { type: "text/javascript" }));
  worker = new Worker(url);
  readyPromise = new Promise((resolve, reject) => {
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "ready") { worker?.removeEventListener("message", onMsg); resolve(); }
      if (e.data?.type === "load_error") { worker?.removeEventListener("message", onMsg); reject(new Error(e.data.message)); }
    };
    worker!.addEventListener("message", onMsg);
  });
  readyPromise.catch(() => { worker?.terminate(); worker = null; readyPromise = null; });
  return readyPromise;
}

export const warmRunner = () => { void boot().catch(() => {}); };

/** Runs the given files' visible tests (or `select` node ids). Terminates and recreates the worker on timeout. */
export async function runRepoTests(files: Record<string, string>, opts: { select?: string[]; timeoutMs?: number; onStatus?: (s: string) => void } = {}): Promise<PyRunResult> {
  opts.onStatus?.("Loading Python in your browser (first run downloads ~10 MB, then it's cached)…");
  try { await boot(); } catch { return { status: "unavailable", results: {}, output: "Python couldn't load in this browser. Your work is saved; Submit still grades it on the server.", ms: 0 }; }
  opts.onStatus?.("Running the visible tests…");
  const w = worker!;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      w.terminate(); worker = null; readyPromise = null;
      resolve({ status: "timeout", results: {}, output: `Stopped after ${Math.round((opts.timeoutMs ?? 30_000) / 1000)} s — an infinite loop, a long sleep or very slow code. The runner was restarted.`, ms: opts.timeoutMs ?? 30_000 });
    }, opts.timeoutMs ?? 30_000);
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type !== "result") return;
      clearTimeout(timer); w.removeEventListener("message", onMsg);
      const out = String(e.data.output ?? "");
      resolve({ status: "ok", results: e.data.results ?? {}, output: out.length > 400_000 ? out.slice(0, 400_000) + "\n[truncated]" : out, ms: e.data.ms ?? 0 });
    };
    w.addEventListener("message", onMsg);
    w.postMessage({ files, select: opts.select ?? [] });
  });
}
