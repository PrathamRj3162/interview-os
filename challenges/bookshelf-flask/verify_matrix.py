"""Quality gate for a challenge: the buggy app must fail ONLY because of the planted bugs,
every planted bug must be caught by >=1 visible test, the reference must pass everything,
and results must not depend on test order or on running tests together vs alone."""
import itertools, json, pathlib, random, shutil, subprocess, sys, tempfile
from build_variants import BUGS, build, ROOT

TESTS = pathlib.Path(tempfile.mkdtemp()) / "tests"
shutil.copytree(ROOT / "candidate" / "tests", TESTS)
for f in (ROOT / "hidden-tests").glob("*.py"):
    shutil.copy(f, TESTS / f.name)
REF = ROOT / "reference" / "app"

def run(app_dir: pathlib.Path, extra=()):
    work = pathlib.Path(tempfile.mkdtemp())
    shutil.copytree(app_dir, work / "app", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(TESTS, work / "tests")
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "-rf", "--tb=no", *extra],
                       cwd=work, capture_output=True, text=True)
    failed = sorted(l.split(" ")[1].split(" - ")[0] for l in r.stdout.splitlines() if l.startswith("FAILED"))
    shutil.rmtree(work, ignore_errors=True)
    return r.returncode, failed, r.stdout.strip().splitlines()[-1]

ok = True
def check(cond, msg):
    global ok
    print(("PASS " if cond else "FAIL ") + msg); ok &= bool(cond)

tmp = pathlib.Path(tempfile.mkdtemp())
code, failed, tail = run(REF)
check(code == 0, f"reference solution passes everything ({tail})")

build(tmp / "all")
code, failed_all, tail = run(tmp / "all")
vis_failed = [f for f in failed_all if "test_visible" in f]
check(len(vis_failed) == len(BUGS), f"buggy app fails exactly one visible test per planted bug ({len(BUGS)}), got {len(vis_failed)}: {tail}")

for bid in BUGS:
    build(tmp / bid, only={bid})
    _, f, _ = run(tmp / bid)
    vis = [x for x in f if "test_visible" in x]
    check(len(vis) == 1, f"bug '{bid}' alone is caught by exactly one visible test ({len(vis)} visible, {len(f)-len(vis)} hidden fail)")

# partial-credit sanity: fixing exactly one bug must change the visible score by exactly the tests it owns
for bid in BUGS:
    build(tmp / ("fix-" + bid), skip={bid})
    _, f, _ = run(tmp / ("fix-" + bid))
    check(len([x for x in f if "test_visible" in x]) == len(vis_failed) - 1,
          f"fixing only '{bid}' raises the visible score by exactly 1 (every fix gives visible progress)")

# order / isolation independence on the reference solution
_w = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(REF, _w / "app", ignore=shutil.ignore_patterns("__pycache__")); shutil.copytree(TESTS, _w / "tests")
ids = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider"],
                     cwd=_w, capture_output=True, text=True).stdout.splitlines()
ids = [i for i in ids if "::" in i]
random.seed(7)
for trial in range(3):
    shuffled = ids[:]; random.shuffle(shuffled)
    work = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(REF, work / "app", ignore=shutil.ignore_patterns("__pycache__")); shutil.copytree(TESTS, work / "tests")
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "--tb=no", *[i.replace("tests/", "tests/") for i in shuffled]], cwd=work, capture_output=True, text=True)
    check(r.returncode == 0, f"reference passes in shuffled order #{trial+1}")
    shutil.rmtree(work, ignore_errors=True)
alone_fail = 0
work = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(REF, work / "app", ignore=shutil.ignore_patterns("__pycache__")); shutil.copytree(TESTS, work / "tests")
for i in ids[:: max(1, len(ids)//12)]:
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "--tb=no", i], cwd=work, capture_output=True, text=True)
    alone_fail += r.returncode != 0
check(alone_fail == 0, "sampled tests also pass when run alone (no hidden inter-test dependency)")
shutil.rmtree(work, ignore_errors=True); shutil.rmtree(tmp, ignore_errors=True)
print("\nALL GOOD" if ok else "\nPROBLEMS FOUND"); sys.exit(0 if ok else 1)
