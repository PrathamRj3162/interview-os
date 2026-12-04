"""Runs pytest on tests/visible (+ tests/hidden if present); prints one @@RESULTS@@ JSON line. Honours SEED and ONLY."""
import json, os, random, subprocess, sys, tempfile, xml.etree.ElementTree as ET
ids = []
for kind in ("visible", "hidden"):
    d = os.path.join("tests", kind)
    if os.path.isdir(d):
        out = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider", d], capture_output=True, text=True).stdout
        ids += [l for l in out.splitlines() if "::" in l]
if os.environ.get("ONLY"):
    want = os.environ["ONLY"].split("::", 1)[1]; ids = [i for i in ids if i.split("::", 1)[1] == want]
if os.environ.get("SEED"):
    random.Random(int(os.environ["SEED"])).shuffle(ids)
xml = tempfile.mktemp(suffix=".xml")
subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "-p", "no:randomly", f"--junitxml={xml}", *ids], capture_output=True, text=True)
results = []
try:
    for tc in ET.parse(xml).getroot().iter("testcase"):
        kind = "hidden" if "test_hidden" in tc.get("classname", "") else "visible"
        name = tc.get("name")
        results.append({"id": f"{kind}::{name}", "pass": not any(ch.tag in ("failure", "error") for ch in tc)})
except (FileNotFoundError, ET.ParseError):
    pass
print("@@RESULTS@@" + json.dumps({"results": results}))
