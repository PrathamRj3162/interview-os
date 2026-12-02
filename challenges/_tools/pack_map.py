"""Records which visible and hidden tests each planted bug breaks (used for per-bug results in the report).
Run from a pack directory: python ../_tools/pack_map.py  -> writes map.json. Needs flask + pytest."""
import json, pathlib, shutil, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path.cwd()))
from build_variants import BUGS, build, ROOT  # noqa: E402

TESTS = pathlib.Path(tempfile.mkdtemp()) / "tests"
shutil.copytree(ROOT / "candidate" / "tests", TESTS)
for f in (ROOT / "hidden-tests").glob("*.py"):
    shutil.copy(f, TESTS / f.name)

def failing(app_dir):
    work = pathlib.Path(tempfile.mkdtemp())
    shutil.copytree(app_dir, work / "app", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(TESTS, work / "tests")
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "-rf", "--tb=no"], cwd=work, capture_output=True, text=True)
    shutil.rmtree(work, ignore_errors=True)
    return sorted(l.split(" ")[1] for l in r.stdout.splitlines() if l.startswith("FAILED"))

out, tmp = {}, pathlib.Path(tempfile.mkdtemp())
for bid, (_, _, _, symptom) in BUGS.items():
    build(tmp / bid, only={bid})
    f = failing(tmp / bid)
    out[bid] = {"symptom": symptom, "visible": [x for x in f if "test_visible" in x], "hidden": [x for x in f if "test_visible" not in x]}
(ROOT / "map.json").write_text(json.dumps(out, indent=2) + "\n")
shutil.rmtree(tmp, ignore_errors=True)
print(f"wrote map.json for {len(out)} bugs")
