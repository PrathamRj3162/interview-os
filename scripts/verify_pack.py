"""Language-agnostic quality gate for a repo-challenge pack.

Pack layout:
  meta.json     {"slug", "stack", "run": [argv...]}   # run inside a workdir = reference files (+bugs) + tests/
  bugs.json     [{"id","file","old","new","symptom","inTicket"}]
  reference/    correct project (no tests)
  tests/visible/  tests the candidate sees
  tests/hidden/   tests the candidate never sees
Runner contract: prints ONE line `@@RESULTS@@ {"results":[{"id":..., "pass":bool}]}`; honours env SEED (shuffle order)
and ONLY (run a single test id). Exit code is ignored; only the JSON counts (so a crashing suite = all fail).
"""
import json, os, pathlib, random, shutil, subprocess, sys, tempfile

def load(pack):
    pack = pathlib.Path(pack)
    return pack, json.loads((pack / "meta.json").read_text()), json.loads((pack / "bugs.json").read_text())

def build(pack, bugs, out, active):
    shutil.copytree(pack / "reference", out, ignore=shutil.ignore_patterns("__pycache__", "*.class", "node_modules"))
    for b in bugs:
        if b["id"] in active:
            f = out / b["file"]; t = f.read_text()
            assert t.count(b["old"]) == 1, f"bug {b['id']}: anchor must occur exactly once in {b['file']} (found {t.count(b['old'])})"
            f.write_text(t.replace(b["old"], b["new"], 1))
    shutil.copytree(pack / "tests", out / "tests")

def run(pack, meta, bugs, active, seed=None, only=None, timeout=120):
    work = pathlib.Path(tempfile.mkdtemp()) / "w"
    build(pack, bugs, work, active)
    env = dict(os.environ); env.pop("ONLY", None)
    if seed is not None: env["SEED"] = str(seed)
    if only: env["ONLY"] = only
    try:
        r = subprocess.run(meta["run"], cwd=work, env=env, capture_output=True, text=True, timeout=timeout)
        out = r.stdout
    except subprocess.TimeoutExpired:
        out = ""
    shutil.rmtree(work.parent, ignore_errors=True)
    line = next((l for l in out.splitlines() if l.startswith("@@RESULTS@@")), None)
    if line is None:
        return None, out[-2000:] + (r.stderr[-2000:] if 'r' in dir() else "")
    return {x["id"]: x["pass"] for x in json.loads(line[len("@@RESULTS@@"):])["results"]}, ""

def main(pack_dir):
    pack, meta, bugs = load(pack_dir)
    ok = True
    def check(c, m):
        nonlocal ok; print(("PASS " if c else "FAIL ") + m); ok &= bool(c)
    allbugs = {b["id"] for b in bugs}
    ref, err = run(pack, meta, bugs, set())
    check(ref is not None, "runner produced results for the reference" + ("" if ref else f"\n{err}"))
    if ref is None: return 1
    vis = sorted(k for k in ref if k.startswith("visible::")); hid = sorted(k for k in ref if k.startswith("hidden::"))
    check(all(ref.values()), f"reference passes all {len(vis)} visible + {len(hid)} hidden")
    check(len(vis) == len(bugs), f"one visible test per planted bug ({len(vis)} visible, {len(bugs)} bugs)")
    buggy, _ = run(pack, meta, bugs, allbugs)
    vfail = [k for k in vis if not buggy.get(k)]
    check(len(vfail) == len(bugs), f"all-bugs build fails exactly {len(bugs)} visible tests (got {len(vfail)})")
    owner = {}
    for b in bugs:
        one, _ = run(pack, meta, bugs, {b["id"]})
        f = [k for k in vis if not one.get(k)]
        check(len(f) == 1, f"bug '{b['id']}' alone breaks exactly one visible test -> {f}")
        if f: owner.setdefault(f[0], []).append(b["id"])
        fixed_one, _ = run(pack, meta, bugs, allbugs - {b["id"]})
        check(sum(not fixed_one.get(k) for k in vis) == len(bugs) - 1, f"fixing only '{b['id']}' raises the visible score by exactly 1")
    check(all(len(v) == 1 for v in owner.values()), "no visible test is shared by two bugs")
    for s in (1, 2, 3):
        r, _ = run(pack, meta, bugs, set(), seed=s)
        check(r is not None and all(r.values()), f"reference passes in shuffled order (seed {s})")
    a, _ = run(pack, meta, bugs, set(), seed=9); b2, _ = run(pack, meta, bugs, set(), seed=9)
    check(a == b2, "results are deterministic across two identical runs")
    sample = (vis + hid)[:: max(1, (len(vis) + len(hid)) // 10)]
    alone = [t for t in sample if not (run(pack, meta, bugs, set(), only=t)[0] or {}).get(t)]
    check(not alone, f"sampled tests pass when run alone ({len(sample)} sampled) {alone}")
    tick = [b for b in bugs if not b.get("inTicket", True)]
    check(len(tick) >= 1, f"at least one bug is README-only, not in the ticket ({[b['id'] for b in tick]})")
    print("\nALL GOOD" if ok else "\nPROBLEMS FOUND")
    return 0 if ok else 1

def make_candidate(pack_dir, out):
    """Generate what the candidate gets: buggy src + visible tests + README + TICKET. Never hidden tests or bugs.json."""
    pack, meta, bugs = load(pack_dir); out = pathlib.Path(out)
    if out.exists(): shutil.rmtree(out)
    build(pack, bugs, out, {b["id"] for b in bugs})
    shutil.rmtree(out / "tests" / "hidden")
    for f in ("README.md", "TICKET.md"):
        shutil.copy(pack / f, out / f)
    leaked = [p for p in out.rglob("*") if p.is_file() and ("hidden" in p.name or p.name in ("bugs.json", "meta.json"))]
    assert not leaked, f"leak: {leaked}"

if __name__ == "__main__":
    if sys.argv[1] == "candidate": make_candidate(sys.argv[2], sys.argv[3])
    else: sys.exit(main(sys.argv[1]))
