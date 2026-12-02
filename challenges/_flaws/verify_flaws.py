"""Gate for the planted-flaw library: correct passes sample+edge; flawed passes the sample (looks right) and fails >=1 edge."""
import json, subprocess, sys
sys.path.insert(0, ".")
import python_flaws as P

def call(fid, which, i, kind, timeout):
    try:
        r = subprocess.run([sys.executable, "python_flaws.py", fid, which, str(i), kind], capture_output=True, text=True, timeout=timeout)
        return r.stdout.strip() == "true"
    except subprocess.TimeoutExpired:
        return False

bad = 0
for fid, f in P.F.items():
    t = f["timeout"] + 1.0  # interpreter start-up
    c_ok = all(call(fid, "correct", i, k, t) for k in ("sample", "edge") for i in range(len(f[k])))
    looks_right = all(call(fid, "flawed", i, "sample", t) for i in range(len(f["sample"])))
    caught = [i for i in range(len(f["edge"])) if not call(fid, "flawed", i, "edge", t)]
    good = c_ok and looks_right and caught
    bad += not good
    print(f"{'PASS' if good else 'FAIL'} {fid:16} correct={c_ok} flaw-passes-sample={looks_right} caught-by-edge={caught}")
print("\nALL GOOD" if not bad else f"\n{bad} PROBLEMS"); sys.exit(1 if bad else 0)
