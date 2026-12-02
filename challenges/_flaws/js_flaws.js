// Planted flaws (JavaScript). Each: correct, flawed, sample (flaw must pass), edge (flaw must fail >= 1).
const deq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const F = {
  "JS-SORT-DEFAULT": { problem: "kth smallest number", tell: "Array.sort() without a comparator sorts as strings ([10,9,1] -> [1,10,9])",
    correct: (a, k) => [...a].sort((x, y) => x - y)[k - 1], flawed: (a, k) => [...a].sort()[k - 1],
    sample: [[[[3, 1, 2], 2], 2]], edge: [[[[10, 9, 1], 2], 9], [[[-1, -2, 3], 1], -2]] },
  "JS-BIG-PRECISION": { problem: "sum of transaction ids (up to 9e18)", tell: "Number loses precision above 2^53; use BigInt / string",
    correct: (ids) => ids.reduce((s, x) => s + BigInt(x), 0n).toString(), flawed: (ids) => String(ids.reduce((s, x) => s + Number(x), 0)),
    sample: [[[["1", "2", "3"]], "6"]], edge: [[[["9007199254740993", "0"]], "9007199254740993"]] },
  "JS-FILL-ALIAS": { problem: "adjacency list for n nodes", tell: "Array(n).fill([]) shares ONE array across all nodes",
    correct: (n, e) => { const g = Array.from({ length: n }, () => []); for (const [u, v] of e) g[u].push(v); return g; },
    flawed: (n, e) => { const g = Array(n).fill([]); for (const [u, v] of e) g[u].push(v); return g; },
    sample: [[[1, [[0, 0]]], [[0]]]], edge: [[[2, [[0, 1]]], [[1], []]]] },
  "JS-SPREAD-MAX": { problem: "max of an array (n up to 1e6)", tell: "Math.max(...arr) spreads 1e6 arguments and throws RangeError",
    correct: (a) => a.reduce((m, x) => (x > m ? x : m), -Infinity), flawed: (a) => Math.max(...a),
    sample: [[[[1, 5, 3]], 5]], edge: [[[Array.from({ length: 1_000_000 }, (_, i) => i)], 999999]] },
  "JS-OBJ-KEY-ORDER": { problem: "group items by code, keep first-seen order", tell: "plain-object integer-like keys iterate in numeric order; use Map",
    correct: (xs) => { const m = new Map(); for (const [k, v] of xs) { if (!m.has(k)) m.set(k, []); m.get(k).push(v); } return [...m.keys()]; },
    flawed: (xs) => { const o = {}; for (const [k, v] of xs) (o[k] ??= []).push(v); return Object.keys(o); },
    sample: [[[[["b", 1], ["a", 2]]], ["b", "a"]]], edge: [[[[["20", 1], ["10", 2]]], ["20", "10"]]] },
  "JS-FLOAT-CMP": { problem: "does the cart total equal the paid amount (rupees, 2 decimals)?", tell: "0.1 + 0.2 !== 0.3; compare in integer paise",
    correct: (items, paid) => items.reduce((s, x) => s + Math.round(x * 100), 0) === Math.round(paid * 100), flawed: (items, paid) => items.reduce((s, x) => s + x, 0) === paid,
    sample: [[[[1.5, 2.5], 4], true]], edge: [[[[0.1, 0.2], 0.3], true]] },
};
const safe = (fn, args) => { try { return fn(...args); } catch { return Symbol("threw"); } };
let bad = 0;
for (const [id, f] of Object.entries(F)) {
  const cOk = [...f.sample, ...f.edge].every(([a, e]) => deq(safe(f.correct, a), e));
  const looks = f.sample.every(([a, e]) => deq(safe(f.flawed, a), e));
  const caught = f.edge.map(([a, e], i) => (deq(safe(f.flawed, a), e) ? -1 : i)).filter((i) => i >= 0);
  const good = cOk && looks && caught.length > 0; bad += !good;
  console.log(`${good ? "PASS" : "FAIL"} ${id.padEnd(18)} correct=${cOk} flaw-passes-sample=${looks} caught-by-edge=[${caught}]`);
}
console.log(bad ? `\n${bad} PROBLEMS` : "\nALL GOOD"); process.exit(bad ? 1 : 0);
