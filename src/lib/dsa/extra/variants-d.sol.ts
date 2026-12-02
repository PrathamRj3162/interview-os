import type { Solution } from "../solutions";
import type { Rng } from "../rng";

/** Follow-up variants, batch D: mostly Hard follow-ups. */
const sizes = [8, 60, 600, 3000];
const grid = (r: Rng, h: number, w: number, p: number) => Array.from({ length: h }, () => Array.from({ length: w }, () => (r.next() < p ? "1" : "0")).join(""));

export const VARIANTS_D_SOL: Record<string, Solution> = {
  "v-count-inversions": {
    hints: ["An inversion is i < j with a[i] > a[j].", "Merge sort: when an element from the right half is placed before remaining left elements, it forms inversions with all of them.", "Add (left remaining) during each merge."],
    brute: { time: "O(n²)", idea: "Every pair." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Merge sort counting (or a Fenwick tree)." },
    ref: function (nums: number[]) { const a = [...nums]; const tmp = new Array(a.length); const go = (lo: number, hi: number): number => { if (hi - lo < 2) return 0; const m = (lo + hi) >> 1; let c = go(lo, m) + go(m, hi), i = lo, j = m, k = lo; while (i < m || j < hi) { if (j >= hi || (i < m && a[i] <= a[j])) tmp[k++] = a[i++]; else { c += m - i; tmp[k++] = a[j++]; } } for (let t = lo; t < hi; t++) a[t] = tmp[t]; return c; }; return go(0, a.length); },
    gen: (r) => [[[2, 4, 1, 3, 5]], [[5, 4, 3, 2, 1]], [[1]], ...[10, 500, 10000, 50000].map((n) => [r.arr(n, -100000, 100000)])],
  },
  "v-max-sum-submatrix": {
    hints: ["Fix a top row and a bottom row; collapse the columns between them into one array.", "Run Kadane on that array.", "O(rows² · cols) overall."],
    brute: { time: "O(r²c²)", idea: "Every rectangle with 2D prefix sums." }, optimal: { time: "O(r² · c)", space: "O(c)", idea: "Row pairs + Kadane." },
    ref: function (m: number[][]) { const R = m.length, C = m[0].length; let best = -Infinity; for (let t = 0; t < R; t++) { const col = new Array(C).fill(0); for (let b = t; b < R; b++) { for (let j = 0; j < C; j++) col[j] += m[b][j]; let cur = -Infinity; for (const x of col) { cur = Math.max(x, cur + x); best = Math.max(best, cur); } } } return best; },
    gen: (r) => [[[[1, 2, -1, -4, -20], [-8, -3, 4, 2, 1], [3, 8, 10, 1, 3], [-4, -1, 1, 7, -6]]], [[[-5]]], [[[-1, -2], [-3, -4]]], ...[[5, 5], [30, 30], [80, 80]].map(([a, b]) => [Array.from({ length: a }, () => r.arr(b, -50, 50))])],
  },
  "v-min-insert-palindrome": {
    hints: ["Characters already forming a palindromic subsequence can stay.", "Insertions = n − (longest palindromic subsequence).", "LPS = LCS(s, reverse(s))."],
    brute: { time: "O(2ⁿ)", idea: "Recursion on the two ends." }, optimal: { time: "O(n²)", space: "O(n)", idea: "Interval DP / LCS with the reverse." },
    ref: function (s: string) { const t = [...s].reverse().join(""); let prev = new Array(s.length + 1).fill(0); for (let i = 1; i <= s.length; i++) { const cur = [0]; for (let j = 1; j <= s.length; j++) cur[j] = s[i - 1] === t[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; } return s.length - prev[s.length]; },
    gen: (r) => [["zzazz"], ["mbadm"], ["leetcode"], [""], ...[20, 300, 1500].map((n) => [r.str(n, "abc")])],
  },
  "v-palindrome-min-cuts": {
    hints: ["isPal[i][j] tells you whether s[i..j] is a palindrome (expand around centres).", "cuts[j] = min over palindromic s[i..j] of cuts[i − 1] + 1.", "A palindrome starting at 0 needs no cut."],
    brute: { time: "O(2ⁿ)", idea: "Every partition." }, optimal: { time: "O(n²)", space: "O(n)", idea: "Centre expansion feeding a cuts array." },
    ref: function (s: string) { const n = s.length; if (!n) return 0; const cut = Array.from({ length: n }, (_, i) => i); for (let c = 0; c < n; c++) for (const [a, b] of [[c, c], [c, c + 1]]) { let i = a, j = b; while (i >= 0 && j < n && s[i] === s[j]) { cut[j] = Math.min(cut[j], i === 0 ? 0 : cut[i - 1] + 1); i--; j++; } } return cut[n - 1]; },
    gen: (r) => [["aab"], ["a"], ["ab"], ["racecarx"], ...[30, 400, 1500].map((n) => [r.str(n, "ab")])],
  },
  "v-matrix-chain-cost": {
    hints: ["Matrix i has shape dims[i] × dims[i + 1].", "cost[i][j] = min over k of cost[i][k] + cost[k + 1][j] + dims[i]·dims[k + 1]·dims[j + 1].", "Fill by increasing chain length."],
    brute: { time: "O(Catalan(n))", idea: "Every parenthesisation." }, optimal: { time: "O(n³)", space: "O(n²)", idea: "Interval DP." },
    ref: function (dims: number[]) { const n = dims.length - 1; if (n < 2) return 0; const c = Array.from({ length: n }, () => new Array(n).fill(0)); for (let len = 2; len <= n; len++) for (let i = 0; i + len - 1 < n; i++) { const j = i + len - 1; c[i][j] = Infinity; for (let k = i; k < j; k++) c[i][j] = Math.min(c[i][j], c[i][k] + c[k + 1][j] + dims[i] * dims[k + 1] * dims[j + 1]); } return c[0][n - 1]; },
    gen: (r) => [[[10, 30, 5, 60]], [[40, 20, 30, 10, 30]], [[5, 10]], ...[6, 20, 60].map((n) => [r.arr(n, 1, 100)])],
  },
  "v-distinct-subsequences-count": {
    hints: ["dp = number of distinct subsequences so far (including the empty one).", "Adding character c doubles dp, minus what c contributed the last time it appeared.", "Answer = dp − 1 (drop the empty subsequence), modulo 1,000,000,007."],
    brute: { time: "O(2ⁿ)", idea: "Enumerate subsequences into a set." }, optimal: { time: "O(n)", space: "O(26)", idea: "Doubling DP with last-seen correction." },
    ref: function (s: string) { const M = 1000000007, last = new Map<string, number>(); let dp = 1; for (const c of s) { const prev = dp; dp = (2 * dp - (last.get(c) ?? 0) + M) % M; last.set(c, prev); } return (dp - 1 + M) % M; },
    gen: (r) => [["abc"], ["aba"], ["aaa"], ...sizes.map((n) => [r.str(n, "abcd")])],
  },
  "v-min-add-valid": {
    hints: ["Scan with a balance counter.", "A ')' with no open '(' needs an insertion; reset to 0.", "Leftover open '(' each need a ')'."],
    brute: { time: "O(n²)", idea: "Repeatedly remove matched pairs, then count leftovers." }, optimal: { time: "O(n)", space: "O(1)", idea: "Balance counting." },
    ref: function (s: string) { let open = 0, add = 0; for (const c of s) { if (c === "(") open++; else if (open) open--; else add++; } return add + open; },
    gen: (r) => [["())"], ["((("], ["()))(("], [""], ...sizes.map((n) => [r.str(n, "()")])],
  },
  "v-count-squares": {
    hints: ["side[i][j] = largest all-'1' square ending at (i, j).", "That cell is the bottom-right corner of exactly side[i][j] squares.", "Sum all side values."],
    brute: { time: "O(h·w·min²)", idea: "Try every square." }, optimal: { time: "O(h·w)", space: "O(w)", idea: "Square DP, summed." },
    ref: function (rows: string[]) { const w = rows[0].length; let prev = new Array(w + 1).fill(0), total = 0; for (const row of rows) { const cur = new Array(w + 1).fill(0); for (let j = 1; j <= w; j++) if (row[j - 1] === "1") { cur[j] = 1 + Math.min(prev[j], cur[j - 1], prev[j - 1]); total += cur[j]; } prev = cur; } return total; },
    gen: (r) => [[["0111", "1111", "0111"]], [["101", "110", "110"]], [["0"]], ...[[6, 6], [60, 60], [200, 200]].map(([a, b]) => [grid(r, a, b, 0.75)])],
  },
  "v-valid-sudoku": {
    hints: ["Only the filled cells matter.", "Each digit may appear once per row, once per column and once per 3 × 3 box.", "Keep three sets of seen (row, digit), (col, digit), (box, digit)."],
    brute: { time: "O(81²)", idea: "Compare every pair of filled cells." }, optimal: { time: "O(81)", space: "O(81)", idea: "Hash sets per row, column and box." },
    ref: function (board: string[]) { const seen = new Set<string>(); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const c = board[i][j]; if (c === ".") continue; const keys = [`r${i}${c}`, `c${j}${c}`, `b${Math.floor(i / 3)}${Math.floor(j / 3)}${c}`]; if (keys.some((k) => seen.has(k))) return false; keys.forEach((k) => seen.add(k)); } return true; },
    gen: (r) => { const solved = ["534678912", "672195348", "198342567", "859761423", "426853791", "713924856", "961537284", "287419635", "345286179"]; const holes = (p: number) => solved.map((row) => [...row].map((c) => (r.next() < p ? "." : c)).join("")); const broken = () => { const b = holes(0.5).map((row) => [...row]); const i = r.int(0, 8), j = r.int(0, 7); const k = b[i].findIndex((c, x) => x !== j && c !== "."); if (k >= 0 && b[i][j] !== ".") b[i][j] = b[i][k]; else { b[i][j] = "5"; b[i][j + 1] = "5"; } return b.map((x) => x.join("")); }; return [[holes(0.6)], [broken()], [Array(9).fill(".........")], [holes(0.3)], [broken()], [holes(0.1)]]; },
  },
  "v-smallest-unreachable-sum": {
    hints: ["Sort the values.", "Keep reach = the smallest sum you can't make yet (start at 1).", "If the next value is ≤ reach, everything up to reach + value − 1 becomes makeable; otherwise reach is the answer."],
    brute: { time: "O(2ⁿ)", idea: "All subset sums." }, optimal: { time: "O(n log n)", space: "O(1)", idea: "Greedy coverage on sorted values." },
    ref: function (nums: number[]) { const a = [...nums].sort((x, y) => x - y); let reach = 1; for (const x of a) { if (x > reach) break; reach += x; } return reach; },
    gen: (r) => [[[1, 2, 3, 8]], [[1, 1, 3, 4]], [[2]], ...sizes.map((n) => [r.arr(n, 1, 40)])],
  },
  "v-count-smaller-before": {
    hints: ["Mirror of 'smaller after self': look left instead.", "Walk left to right and query how many earlier values are smaller.", "A Fenwick tree over compressed values answers each query in O(log n)."],
    brute: { time: "O(n²)", idea: "Scan everything to the left." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Coordinate compression + Fenwick tree." },
    ref: function (nums: number[]) { const vals = [...new Set(nums)].sort((a, b) => a - b), pos = new Map(vals.map((v, i) => [v, i + 1])), bit = new Array(vals.length + 1).fill(0), out: number[] = []; for (const x of nums) { let i = pos.get(x)! - 1, c = 0; while (i > 0) { c += bit[i]; i -= i & -i; } out.push(c); i = pos.get(x)!; while (i <= vals.length) { bit[i]++; i += i & -i; } } return out; },
    gen: (r) => [[[5, 2, 6, 1]], [[1, 1, 1]], [[3]], ...[10, 500, 5000, 30000].map((n) => [r.arr(n, -10000, 10000)])],
  },
  "v-count-bridges": {
    hints: ["A bridge is an edge whose removal disconnects the graph.", "Tarjan: discovery time and low-link via DFS.", "Edge (u, v) is a bridge when low[v] > disc[u]."],
    brute: { time: "O(e · (n + e))", idea: "Remove each edge, test connectivity." }, optimal: { time: "O(n + e)", space: "O(n + e)", idea: "Tarjan's bridge-finding DFS (iterative)." },
    ref: function (n: number, edges: number[][]) { const adj: number[][][] = Array.from({ length: n }, () => []); edges.forEach(([a, b], i) => { adj[a].push([b, i]); adj[b].push([a, i]); }); const disc = new Array(n).fill(-1), low = new Array(n).fill(0); let t = 0, bridges = 0; for (let s = 0; s < n; s++) { if (disc[s] >= 0) continue; const st: number[][] = [[s, -1, 0]]; disc[s] = low[s] = t++; while (st.length) { const top = st[st.length - 1]; const [u, pe] = top; if (top[2] < adj[u].length) { const [v, ei] = adj[u][top[2]++]; if (ei === pe) continue; if (disc[v] < 0) { disc[v] = low[v] = t++; st.push([v, ei, 0]); } else low[u] = Math.min(low[u], disc[v]); } else { st.pop(); if (st.length) { const p = st[st.length - 1][0]; low[p] = Math.min(low[p], low[u]); if (low[u] > disc[p]) bridges++; } } } } return bridges; },
    gen: (r) => [[4, [[0, 1], [1, 2], [2, 0], [1, 3]]], [2, [[0, 1]]], [3, [[0, 1], [1, 2], [2, 0]]], ...[10, 300, 3000].map((n) => { const e: number[][] = []; for (let i = 1; i < n; i++) e.push([r.int(0, i - 1), i]); for (let k = 0; k < n >> 1; k++) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b) e.push([a, b]); } return [n, e]; })],
  },
  "v-shortest-path-k-removals": {
    hints: ["The state is (row, col, removals left).", "BFS over states: stepping onto a wall uses one removal.", "If k ≥ rows + cols − 2, the Manhattan distance is reachable directly."],
    brute: { time: "O(4^(hw))", idea: "DFS over all paths." }, optimal: { time: "O(h·w·k)", space: "O(h·w·k)", idea: "BFS with removals in the state." },
    ref: function (grid: number[][], k: number) { const h = grid.length, w = grid[0].length; if (k >= h + w - 2) return h + w - 2; const seen = new Set<number>([k]); let q = [[0, 0, k]], steps = 0; while (q.length) { const nq: number[][] = []; for (const [i, j, left] of q) { if (i === h - 1 && j === w - 1) return steps; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= h || y >= w) continue; const nl = left - grid[x][y]; const key = (x * w + y) * (k + 1) + nl; if (nl >= 0 && !seen.has(key)) { seen.add(key); nq.push([x, y, nl]); } } } q = nq; steps++; } return -1; },
    gen: (r) => [[[[0, 0, 0], [1, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 0]], 1], [[[0, 1, 1], [1, 1, 1], [1, 0, 0]], 1], [[[0]], 0], ...[[6, 6, 2], [20, 20, 4], [40, 40, 6]].map(([a, b, k]) => { const g = Array.from({ length: a }, () => Array.from({ length: b }, () => (r.next() < 0.3 ? 1 : 0))); g[0][0] = 0; g[a - 1][b - 1] = 0; return [g, r.int(0, k)]; })],
  },
  "v-puzzle-solvable": {
    hints: ["Read the 3 × 3 board as a list, skipping the 0.", "Each tile slide preserves the parity of inversions on a 3-wide board.", "Solvable exactly when the inversion count is even."],
    brute: { time: "O(9!)", idea: "BFS over every board state." }, optimal: { time: "O(1)", space: "O(1)", idea: "Inversion parity." },
    ref: function (board: number[][]) { const a = board.flat().filter((x) => x !== 0); let inv = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++; return inv % 2 === 0; },
    gen: (r) => [[[[1, 2, 3], [4, 5, 6], [7, 8, 0]]], [[[1, 2, 3], [4, 5, 6], [8, 7, 0]]], [[[8, 1, 2], [0, 4, 3], [7, 6, 5]]], ...Array.from({ length: 6 }, () => { const v = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]); return [[v.slice(0, 3), v.slice(3, 6), v.slice(6)]]; })],
  },
  "v-reach-zero": {
    hints: ["From index i you can jump to i + arr[i] or i − arr[i].", "BFS (or DFS) from the start over valid indices.", "Return true when you land on a 0."],
    brute: { time: "O(2ⁿ)", idea: "Recursion without memo." }, optimal: { time: "O(n)", space: "O(n)", idea: "BFS with visited." },
    ref: function (arr: number[], start: number) { const seen = new Array(arr.length).fill(false), st = [start]; while (st.length) { const i = st.pop()!; if (i < 0 || i >= arr.length || seen[i]) continue; if (arr[i] === 0) return true; seen[i] = true; st.push(i + arr[i], i - arr[i]); } return false; },
    gen: (r) => [[[4, 2, 3, 0, 3, 1, 2], 5], [[3, 0, 2, 1, 2], 2], [[1], 0], ...sizes.map((n) => { const a = r.arr(n, 1, 6); if (r.next() < 0.6) a[r.int(0, n - 1)] = 0; return [a, r.int(0, n - 1)]; })],
  },
  "v-aggressive-cows": {
    hints: ["Binary-search the minimum distance d.", "Greedy check: place a cow at the first stall, then at the next stall at least d away.", "Feasibility shrinks as d grows."],
    brute: { time: "O(n · range)", idea: "Try every distance." }, optimal: { time: "O(n log n + n log range)", space: "O(1)", idea: "Sort + binary search on the answer." },
    ref: function (stalls: number[], k: number) { const a = [...stalls].sort((x, y) => x - y); let lo = 0, hi = a[a.length - 1] - a[0]; while (lo < hi) { const m = Math.floor((lo + hi + 1) / 2); let placed = 1, last = a[0]; for (const x of a) if (x - last >= m) { placed++; last = x; } if (placed >= k) lo = m; else hi = m - 1; } return lo; },
    gen: (r) => [[[1, 2, 4, 8, 9], 3], [[5, 4, 3, 2, 1, 1000000000], 2], [[0, 10], 2], ...sizes.map((n) => [r.distinct(n, 0, 1000000), r.int(2, Math.min(n, 50))])],
  },
  "v-pair-chain": {
    hints: ["Pair [c, d] can follow [a, b] when b < c.", "Greedy by earliest end, like interval scheduling.", "Count how many you can chain."],
    brute: { time: "O(n²)", idea: "LIS-style DP." }, optimal: { time: "O(n log n)", space: "O(1)", idea: "Sort by end, greedy." },
    ref: function (pairs: number[][]) { const a = pairs.map((p) => [p[0], p[1]]).sort((x, y) => x[1] - y[1]); let n = 0, end = -Infinity; for (const [s, e] of a) if (s > end) { n++; end = e; } return n; },
    gen: (r) => [[[[1, 2], [2, 3], [3, 4]]], [[[1, 2], [7, 8], [4, 5]]], [[[1, 5]]], ...sizes.map((n) => [Array.from({ length: n }, () => { const s = r.int(-1000, 1000); return [s, s + r.int(1, 50)]; })])],
  },
  "v-max-path-sum-grid": {
    hints: ["Moves are right or down.", "best[i][j] = grid[i][j] + max(best[i − 1][j], best[i][j − 1]).", "One row of state is enough."],
    brute: { time: "O(2^(m+n))", idea: "Every path." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "Grid DP." },
    ref: function (grid: number[][]) { const w = grid[0].length; const dp = new Array(w).fill(-Infinity); dp[0] = 0; for (const row of grid) for (let j = 0; j < w; j++) dp[j] = row[j] + Math.max(dp[j], j ? dp[j - 1] : -Infinity); return dp[w - 1]; },
    gen: (r) => [[[[1, 3, 1], [1, 5, 1], [4, 2, 1]]], [[[-1, -2], [-3, -4]]], [[[7]]], ...[[5, 5], [60, 60], [200, 200]].map(([a, b]) => [Array.from({ length: a }, () => r.arr(b, -20, 50))])],
  },
  "v-min-area-rectangle": {
    hints: ["Two points can be opposite corners of an axis-aligned rectangle.", "Check whether the other two corners exist (a hash set of points).", "Track the smallest positive area; 0 if none."],
    brute: { time: "O(n⁴)", idea: "Every four points." }, optimal: { time: "O(n²)", space: "O(n)", idea: "Diagonal pairs + point set." },
    ref: function (points: number[][]) { const s = new Set(points.map((p) => `${p[0]},${p[1]}`)); let best = Infinity; for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) { const [x1, y1] = points[i], [x2, y2] = points[j]; if (x1 === x2 || y1 === y2) continue; if (s.has(`${x1},${y2}`) && s.has(`${x2},${y1}`)) best = Math.min(best, Math.abs(x1 - x2) * Math.abs(y1 - y2)); } return best === Infinity ? 0 : best; },
    gen: (r) => [[[[1, 1], [1, 3], [3, 1], [3, 3], [2, 2]]], [[[1, 1], [1, 3], [3, 1], [3, 3], [4, 1], [4, 3]]], [[[0, 0]]], ...[10, 100, 200].map((n) => { const pts = new Set<string>(); while (pts.size < n) pts.add(`${r.int(0, 15)},${r.int(0, 15)}`); return [[...pts].map((p) => p.split(",").map(Number))]; })],
  },
  "v-calculator-ii": {
    hints: ["No parentheses: * and / bind tighter than + and −.", "Keep a stack of terms; push +n or −n, and fold * or / into the last term.", "Integer division truncates toward zero."],
    brute: { time: "O(n²)", idea: "Repeatedly evaluate the leftmost * or /, then + and −." }, optimal: { time: "O(n)", space: "O(n)", idea: "One pass with a term stack." },
    ref: function (s: string) { const st: number[] = []; let num = 0, op = "+"; const str = s + "+"; for (const c of str) { if (c === " ") continue; if (c >= "0" && c <= "9") { num = num * 10 + Number(c); continue; } if (op === "+") st.push(num); else if (op === "-") st.push(-num); else if (op === "*") st.push(st.pop()! * num); else st.push(Math.trunc(st.pop()! / num)); op = c; num = 0; } return st.reduce((a, b) => a + b, 0); },
    gen: (r) => [["3+2*2"], [" 3/2 "], [" 3+5 / 2 "], ["14-3/2"], ...[5, 20, 80].map((n) => { let e = String(r.int(0, 99)); for (let i = 0; i < n; i++) { const o = r.pick(["+", "-", "*", "/"]); e += ` ${o} ${o === "/" ? r.int(1, 9) : r.int(0, 30)}`; } return [e]; })],
  },
  "v-alien-sorted": {
    hints: ["Map each letter to its rank in the alien order.", "Compare each adjacent pair of words letter by letter.", "A word must not come after a word it is a prefix of."],
    brute: { time: "O(n² · L)", idea: "Compare every pair." }, optimal: { time: "O(total length)", space: "O(26)", idea: "Rank map + adjacent comparisons." },
    ref: function (words: string[], order: string) { const rank = new Map([...order].map((c, i) => [c, i])); for (let i = 0; i + 1 < words.length; i++) { const a = words[i], b = words[i + 1]; let decided = false; for (let k = 0; k < Math.min(a.length, b.length); k++) { if (a[k] !== b[k]) { if (rank.get(a[k])! > rank.get(b[k])!) return false; decided = true; break; } } if (!decided && a.length > b.length) return false; } return true; },
    gen: (r) => { const ab = "abcdefghijklmnopqrstuvwxyz"; return [[["hello", "leetcode"], "hlabcdefgijkmnopqrstuvwxyz"], [["word", "world", "row"], "worldabcefghijkmnpqstuvxyz"], [["apple", "app"], ab], ...[10, 100, 1000].flatMap((n) => { const ord = r.shuffle([...ab]).join(""); const rank = new Map([...ord].map((c, i) => [c, i])); const ws = Array.from({ length: n }, () => r.str(r.int(1, 5), ab.slice(0, 6))).sort((x, y) => { for (let k = 0; k < Math.min(x.length, y.length); k++) if (x[k] !== y[k]) return rank.get(x[k])! - rank.get(y[k])!; return x.length - y.length; }); const bad = [...ws]; if (n > 2) [bad[0], bad[n - 1]] = [bad[n - 1], bad[0]]; return [[ws, ord], [bad, ord]]; })]; },
  },
  "v-count-word-paths": {
    hints: ["Backtrack from every cell matching the first letter.", "Mark cells used on the current path; unmark when returning.", "Count every complete match (different paths count separately)."],
    brute: { time: "O(h·w·4^L)", idea: "Plain backtracking — fine for these limits." }, optimal: { time: "O(h·w·3^L)", space: "O(L)", idea: "Backtracking with pruning on the next letter." },
    ref: function (board: string[], word: string) { const h = board.length, w = board[0].length, used = board.map((x) => Array.from(x, () => false)); let count = 0; const go = (i: number, j: number, k: number) => { if (i < 0 || j < 0 || i >= h || j >= w || used[i][j] || board[i][j] !== word[k]) return; if (k === word.length - 1) { count++; return; } used[i][j] = true; go(i + 1, j, k + 1); go(i - 1, j, k + 1); go(i, j + 1, k + 1); go(i, j - 1, k + 1); used[i][j] = false; }; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) go(i, j, 0); return count; },
    gen: (r) => [[["ABCE", "SFCS", "ADEE"], "SEE"], [["AA", "AA"], "AAA"], [["A"], "B"], ...[[4, 4, 3], [6, 6, 4], [8, 8, 5]].map(([a, b, l]) => [Array.from({ length: a }, () => r.str(b, "AB")), r.str(l, "AB")])],
  },
  "v-count-increasing-paths": {
    hints: ["Every single cell is a path of length 1.", "paths(cell) = 1 + Σ paths(neighbour) over strictly larger neighbours.", "Memoise (or process cells in increasing value order); modulo 1,000,000,007."],
    brute: { time: "O(4^(hw))", idea: "Enumerate paths by DFS." }, optimal: { time: "O(h·w log(hw))", space: "O(h·w)", idea: "DP over cells sorted by value." },
    ref: function (grid: number[][]) { const M = 1000000007, h = grid.length, w = grid[0].length, cells: number[][] = []; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) cells.push([grid[i][j], i, j]); cells.sort((a, b) => b[0] - a[0]); const dp = grid.map((row) => row.map(() => 1)); let tot = 0; for (const [v, i, j] of cells) { for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < h && y < w && grid[x][y] > v) dp[i][j] = (dp[i][j] + dp[x][y]) % M; } tot = (tot + dp[i][j]) % M; } return tot; },
    gen: (r) => [[[[1, 1], [3, 4]]], [[[1], [2]]], [[[5]]], ...[[5, 5], [40, 40], [120, 120]].map(([a, b]) => [Array.from({ length: a }, () => r.arr(b, 1, 100))])],
  },
  "v-closed-islands": {
    hints: ["An island touching the border isn't closed.", "Flood-fill (sink) every land region connected to the border first.", "Then count the remaining islands."],
    brute: { time: "O((hw)²)", idea: "For each island, check whether any cell touches the border." }, optimal: { time: "O(h·w)", space: "O(h·w)", idea: "Sink border islands, then count." },
    ref: function (rows: string[]) { const h = rows.length, w = rows[0].length, g = rows.map((x) => [...x]); const sink = (si: number, sj: number) => { const st = [[si, sj]]; g[si][sj] = "0"; while (st.length) { const [a, b] = st.pop()!; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + da, y = b + db; if (x >= 0 && y >= 0 && x < h && y < w && g[x][y] === "1") { g[x][y] = "0"; st.push([x, y]); } } } }; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) if ((i === 0 || j === 0 || i === h - 1 || j === w - 1) && g[i][j] === "1") sink(i, j); let c = 0; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) if (g[i][j] === "1") { c++; sink(i, j); } return c; },
    gen: (r) => [[["00000", "01100", "00110", "00000"]], [["111", "101", "111"]], [["0"]], ...[[6, 6], [40, 40], [150, 150]].map(([a, b]) => [grid(r, a, b, 0.45)])],
  },
  "v-max-xor-subarray": {
    hints: ["Subarray XOR = prefix[j] XOR prefix[i].", "So it's 'maximum XOR of two prefix values' — insert prefixes into a binary trie.", "For each new prefix, greedily walk the opposite bits."],
    brute: { time: "O(n²)", idea: "Every subarray." }, optimal: { time: "O(n · 31)", space: "O(n · 31)", idea: "Binary trie over prefix XORs." },
    ref: function (nums: number[]) { const kids: number[][] = [[0, 0]]; const ins = (x: number) => { let node = 0; for (let b = 30; b >= 0; b--) { const bit = (x >> b) & 1; if (!kids[node][bit]) { kids.push([0, 0]); kids[node][bit] = kids.length - 1; } node = kids[node][bit]; } }; const best = (x: number) => { let node = 0, v = 0; for (let b = 30; b >= 0; b--) { const want = ((x >> b) & 1) ^ 1; if (kids[node][want]) { v |= 1 << b; node = kids[node][want]; } else node = kids[node][want ^ 1]; } return v; }; let pre = 0, ans = 0; ins(0); for (const x of nums) { pre ^= x; ans = Math.max(ans, best(pre)); ins(pre); } return ans; },
    gen: (r) => [[[1, 2, 3, 4]], [[8, 1, 2, 12, 7, 6]], [[0]], ...[10, 500, 10000, 50000].map((n) => [r.arr(n, 0, 1000000)])],
  },
  "v-single-number-iii": {
    hints: ["XOR of everything = a XOR b (pairs cancel).", "Pick any set bit of that XOR: a and b differ there.", "Split numbers by that bit and XOR each group; return the two sorted."],
    brute: { time: "O(n)", idea: "Count with a hash map (O(n) space)." }, optimal: { time: "O(n)", space: "O(1)", idea: "XOR partition by a differing bit." },
    ref: function (nums: number[]) { let x = 0; for (const v of nums) x ^= v; const bit = x & -x; let a = 0, b = 0; for (const v of nums) { if (v & bit) a ^= v; else b ^= v; } return [Math.min(a, b), Math.max(a, b)]; },
    gen: (r) => [[[1, 2, 1, 3, 2, 5]], [[-1, 0]], [[0, 1]], ...[10, 200, 10000].map((n) => { const vals = r.distinct(n + 2, -1000000, 1000000); const arr = [vals[0], vals[1]]; for (const v of vals.slice(2)) arr.push(v, v); return [r.shuffle(arr)]; })],
  },
};
