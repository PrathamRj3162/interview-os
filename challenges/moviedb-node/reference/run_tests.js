// Test runner: fresh app per test, optional SEED shuffle and ONLY filter, prints one @@RESULTS@@ JSON line.
const fs = require("fs"), path = require("path");
const { createApp } = require("./src/app");
const tests = [];
for (const kind of ["visible", "hidden"]) {
  const dir = path.join(__dirname, "tests", kind);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".test.js")).sort())
    require(path.join(dir, f))((name, fn) => tests.push({ id: `${kind}::${name}`, fn }));
}
let list = tests;
if (process.env.ONLY) list = tests.filter((t) => t.id === process.env.ONLY);
if (process.env.SEED) { let s = Number(process.env.SEED); const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31); list = [...list].sort(() => rnd() - 0.5); }
const results = [];
for (const t of list) {
  let pass = true, error = "";
  try { t.fn(makeClient()); } catch (e) { pass = false; error = String(e && e.message).slice(0, 300); }
  results.push({ id: t.id, pass, error });
  if (!process.env.QUIET) console.log(`${pass ? "PASS" : "FAIL"} ${t.id}${error ? "  — " + error : ""}`);
}
console.log("@@RESULTS@@" + JSON.stringify({ results }));

function makeClient() {
  let clock = new Date("2026-03-10T10:00:00.000Z"), tick = 0;
  const app = createApp({ now: () => new Date(clock.getTime() + 1000 * tick++) });
  const call = (m) => (url, body, user = "u1") => app.handle(m, url, { body, headers: user ? { "X-User-Id": user } : {} });
  return { get: call("GET"), post: call("POST"), del: call("DELETE"), setNow: (iso) => ((clock = new Date(iso)), (tick = 0)), raw: app };
}
