"""Writes challenges/<slug>/map.json: which visible and hidden tests each planted bug breaks (used for the
report's per-bug results). Reuses the gate's runner. Usage: python scripts/pack_map.py challenges/<slug> [--check]"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from verify_pack import load, run

def build_map(pack_dir):
    pack, meta, bugs = load(pack_dir)
    ref, err = run(pack, meta, bugs, set())
    if ref is None: raise SystemExit(f"reference: runner failed\n{err}")
    tests = {"visible": sorted(k for k in ref if k.startswith("visible::")), "hidden": sorted(k for k in ref if k.startswith("hidden::"))}
    out = {}
    for b in bugs:
        r, err = run(pack, meta, bugs, {b["id"]})
        if r is None: raise SystemExit(f"{b['id']}: runner failed\n{err}")
        failing = sorted(k for k, ok in r.items() if not ok)
        out[b["id"]] = {"symptom": b["symptom"], "inTicket": b.get("inTicket", True),
                        "visible": [k for k in failing if k.startswith("visible::")], "hidden": [k for k in failing if k.startswith("hidden::")]}
    return pack, {"bugs": out, "tests": tests}

if __name__ == "__main__":
    pack, m = build_map(sys.argv[1])
    text = json.dumps(m, indent=1, sort_keys=True) + "\n"
    target = pack / "map.json"
    if "--check" in sys.argv:
        if not target.exists() or target.read_text() != text: raise SystemExit(f"{target} is out of date — run python scripts/pack_map.py {sys.argv[1]}")
        print(f"{target} up to date")
    else:
        target.write_text(text); print(f"wrote {target} ({len(m['bugs'])} bugs, {len(m['tests']['visible'])} visible, {len(m['tests']['hidden'])} hidden)")
