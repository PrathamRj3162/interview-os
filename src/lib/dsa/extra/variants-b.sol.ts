import type { Solution } from "../solutions";
import type { Rng } from "../rng";

/** Follow-up variants, batch B (DP, graphs, grids, backtracking, matrices). */
const grid01 = (r: Rng, h: number, w: number, p: number) => Array.from({ length: h }, () => Array.from({ length: w }, () => (r.next() < p ? "1" : "0")).join(""));
const lexSort = (xs: number[][]) => xs.sort((a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; });

export const VARIANTS_B_SOL: Record<string, Solution> = {
  "v-rob-skip-two": {
    hints: ["Taking house i now forbids houses i − 1 and i − 2.", "best[i] = max(best[i − 1], nums[i] + best[i − 3]).", "Three rolling values are enough."],
    brute: { time: "O(2ⁿ)", idea: "Every valid subset." }, optimal: { time: "O(n)", space: "O(1)", idea: "Linear DP looking three back." },
    ref: function (nums: number[]) { const b: number[] = []; for (let i = 0; i < nums.length; i++) b[i] = Math.max(i >= 1 ? b[i - 1] : 0, nums[i] + (i >= 3 ? b[i - 3] : 0)); return nums.length ? b[nums.length - 1] : 0; },
    gen: (r) => [[[]], [[5, 1, 1, 5]], [[2, 7, 9, 3, 1]], ...[6, 40, 1000, 10000].map((n) => [r.arr(n, 0, 400)])],
  },
  "v-fewest-coins-once": {
    hints: ["Each coin can be used at most once: 0/1 knapsack.", "dp[a] = fewest coins to make a; loop amounts downward for each coin.", "Return −1 when dp[amount] stays infinite."],
    brute: { time: "O(2ⁿ)", idea: "Every subset of coins." }, optimal: { time: "O(n · amount)", space: "O(amount)", idea: "0/1 knapsack, minimising count." },
    ref: function (coins: number[], amount: number) { const dp = new Array(amount + 1).fill(Infinity); dp[0] = 0; for (const c of coins) for (let a = amount; a >= c; a--) dp[a] = Math.min(dp[a], dp[a - c] + 1); return dp[amount] === Infinity ? -1 : dp[amount]; },
    gen: (r) => [[[1, 2, 5], 11], [[1, 2, 5, 3], 11], [[2], 3], [[5], 0], ...[[8, 50], [20, 500], [60, 3000]].map(([n, a]) => [r.arr(n, 1, 100), r.int(0, a)])],
  },
  "v-number-of-lis": {
    hints: ["Track, for each i, the LIS length ending at i AND how many such subsequences there are.", "When a longer one is found reset the count; when equal, add the count.", "Sum the counts of positions with the maximum length."],
    brute: { time: "O(2ⁿ)", idea: "Enumerate subsequences." }, optimal: { time: "O(n²)", space: "O(n)", idea: "Length + count DP." },
    ref: function (nums: number[]) { const n = nums.length, len = new Array(n).fill(1), cnt = new Array(n).fill(1); let best = 0, total = 0; for (let i = 0; i < n; i++) { for (let j = 0; j < i; j++) if (nums[j] < nums[i]) { if (len[j] + 1 > len[i]) { len[i] = len[j] + 1; cnt[i] = cnt[j]; } else if (len[j] + 1 === len[i]) cnt[i] += cnt[j]; } if (len[i] > best) { best = len[i]; total = cnt[i]; } else if (len[i] === best) total += cnt[i]; } return total; },
    // Keep only inputs whose answer fits a 32-bit int (as the statement promises), so C++/Java `int` solutions are fair.
    gen(r) {
      const fits = (a: number[]) => (this.ref as (x: number[]) => number)(a) <= 2 ** 31 - 1;
      const pick = (n: number) => { for (let k = 0; k < 50; k++) { const a = r.arr(n, -30, 30); if (fits(a)) return a; } return r.distinct(n, -100000, 100000); };
      return [[[1, 3, 5, 4, 7]], [[2, 2, 2, 2, 2]], [[1]], ...[8, 60, 500, 1500].map((n) => [pick(n)])];
    },
  },
  "v-longest-non-decreasing": {
    hints: ["Like LIS, but equal values may extend a run.", "Keep tails; binary-search the first tail strictly greater than x.", "Replace it (or append)."],
    brute: { time: "O(n²)", idea: "Quadratic DP." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Patience sorting with upper bound." },
    ref: function (nums: number[]) { const t: number[] = []; for (const x of nums) { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m + 1; else hi = m; } t[lo] = x; } return t.length; },
    gen: (r) => [[[]], [[7, 7, 7]], [[10, 9, 2, 5, 3, 7, 101, 18]], ...[10, 300, 5000, 50000].map((n) => [r.arr(n, 0, 100)])],
  },
  "v-word-break-count": {
    hints: ["ways[i] = number of ways to split the first i characters.", "For each i, try every dictionary word that ends at i.", "Take everything modulo 1,000,000,007."],
    brute: { time: "O(2ⁿ)", idea: "Recursive splitting." }, optimal: { time: "O(n · L)", space: "O(n)", idea: "Counting DP over prefixes." },
    ref: function (s: string, words: string[]) { const M = 1000000007, set = new Set(words), maxL = Math.max(0, ...words.map((w) => w.length)), ways = new Array(s.length + 1).fill(0); ways[0] = 1; for (let i = 1; i <= s.length; i++) for (let l = 1; l <= Math.min(maxL, i); l++) if (set.has(s.slice(i - l, i))) ways[i] = (ways[i] + ways[i - l]) % M; return ways[s.length]; },
    gen: (r) => [["catsanddog", ["cat", "cats", "and", "sand", "dog"]], ["pineapplepenapple", ["apple", "pen", "applepen", "pine", "pineapple"]], ["abc", ["d"]], ...[20, 200, 2000].map((n) => [r.str(n, "ab"), ["a", "b", "ab", "ba", "aab", "abab"]])],
  },
  "v-unique-paths-obstacles": {
    hints: ["paths[i][j] = paths[i − 1][j] + paths[i][j − 1], unless the cell is blocked.", "A blocked cell has 0 paths.", "A blocked start or end means 0."],
    brute: { time: "O(2^(m+n))", idea: "Recurse right/down." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "Grid DP, one row at a time." },
    ref: function (grid: number[][]) { const w = grid[0].length, dp = new Array(w).fill(0); dp[0] = grid[0][0] ? 0 : 1; for (const row of grid) for (let j = 0; j < w; j++) { if (row[j]) dp[j] = 0; else if (j > 0) dp[j] += dp[j - 1]; } return dp[w - 1]; },
    gen: (r) => [[[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], [[[0, 1], [0, 0]]], [[[1]]], ...[[4, 4], [10, 12], [16, 16]].map(([h, w]) => [Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => ((i === 0 && j === 0) || (i === h - 1 && j === w - 1) ? 0 : r.next() < 0.2 ? 1 : 0)))])],
  },
  "v-scs-length": {
    hints: ["A shortest common supersequence keeps their longest common subsequence once.", "Length = |a| + |b| − LCS(a, b).", "Compute the LCS with the usual DP."],
    brute: { time: "O(2^(m+n))", idea: "Try every merge." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "LCS DP." },
    ref: function (a: string, b: string) { let prev = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { const cur = [0]; for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; } return a.length + b.length - prev[b.length]; },
    gen: (r) => [["abac", "cab"], ["", "abc"], ["aaa", "aaa"], ...[[10, 8], [200, 150], [1000, 1000]].map(([m, n]) => [r.str(m, "abcd"), r.str(n, "abcd")])],
  },
  "v-delete-distance": {
    hints: ["Deleting only: what survives in both is a common subsequence.", "Keep the longest one: deletions = |a| + |b| − 2·LCS.", "Same DP as LCS."],
    brute: { time: "O(2^(m+n))", idea: "Try deletions recursively." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "LCS DP." },
    ref: function (a: string, b: string) { let prev = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { const cur = [0]; for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; } return a.length + b.length - 2 * prev[b.length]; },
    gen: (r) => [["sea", "eat"], ["leetcode", "etco"], ["", "a"], ...[[10, 12], [300, 250], [1000, 900]].map(([m, n]) => [r.str(m, "xyz"), r.str(n, "xyz")])],
  },
  "v-climb-k-steps": {
    hints: ["ways[i] = ways[i − 1] + … + ways[i − k].", "Keep a running window sum so each step is O(1).", "Take everything modulo 1,000,000,007 (careful with subtraction)."],
    brute: { time: "O(kⁿ)", idea: "Recursion." }, optimal: { time: "O(n)", space: "O(n)", idea: "DP with a sliding window sum." },
    ref: function (n: number, k: number) { const M = 1000000007, w = new Array(n + 1).fill(0); w[0] = 1; let win = 1; for (let i = 1; i <= n; i++) { w[i] = win; win = (win + w[i]) % M; if (i - k >= 0) win = (win - w[i - k] + M) % M; } return w[n]; },
    gen: (r) => [[4, 2], [5, 3], [1, 1], [10, 10], ...[[50, 3], [1000, 7], [100000, 25]].map(([n, k]) => [r.int(1, n), r.int(1, k)])],
  },
  "v-min-subset-difference": {
    hints: ["Split into two groups: you want one group's sum as close to total/2 as possible.", "Subset-sum DP: which sums up to total/2 are reachable?", "Answer = total − 2 · (best reachable sum ≤ total/2)."],
    brute: { time: "O(2ⁿ)", idea: "Every split." }, optimal: { time: "O(n · total)", space: "O(total)", idea: "Boolean subset-sum DP (or a bitset)." },
    ref: function (nums: number[]) { const tot = nums.reduce((a, b) => a + b, 0), half = Math.floor(tot / 2), can = new Array(half + 1).fill(false); can[0] = true; for (const x of nums) for (let s = half; s >= x; s--) if (can[s - x]) can[s] = true; for (let s = half; s >= 0; s--) if (can[s]) return tot - 2 * s; return tot; },
    gen: (r) => [[[1, 6, 11, 5]], [[3, 9, 7, 3]], [[7]], ...[[8, 50], [40, 100], [100, 200]].map(([n, v]) => [r.arr(n, 1, v)])],
  },
  "v-min-jumps": {
    hints: ["Think in BFS layers: all indices reachable with j jumps form a range.", "Track the current range's end and the farthest reach from it.", "When you pass the range end, you need another jump. If you can't move forward, return −1."],
    brute: { time: "O(n²)", idea: "DP over every earlier index." }, optimal: { time: "O(n)", space: "O(1)", idea: "Greedy BFS by ranges." },
    ref: function (nums: number[]) { let jumps = 0, end = 0, far = 0; for (let i = 0; i < nums.length - 1; i++) { far = Math.max(far, i + nums[i]); if (i === end) { if (far <= i) return -1; jumps++; end = far; } } return jumps; },
    gen: (r) => [[[2, 3, 1, 1, 4]], [[3, 2, 1, 0, 4]], [[0]], ...[10, 100, 3000, 30000].map((n) => [r.arr(n, 0, 6)])],
  },
  "v-max-island-area": {
    hints: ["Flood-fill each unvisited land cell and count its size.", "BFS or DFS, 4-directional.", "Keep the largest size seen."],
    brute: { time: "O((hw)²)", idea: "Flood-fill from every cell without marking." }, optimal: { time: "O(h·w)", space: "O(h·w)", idea: "Flood fill with a visited grid." },
    ref: function (rows: string[]) { const h = rows.length, w = h ? rows[0].length : 0, seen = rows.map((x) => Array.from(x, () => false)); let best = 0; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { if (rows[i][j] !== "1" || seen[i][j]) continue; let area = 0; const st = [[i, j]]; seen[i][j] = true; while (st.length) { const [a, b] = st.pop()!; area++; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + da, y = b + db; if (x >= 0 && y >= 0 && x < h && y < w && rows[x][y] === "1" && !seen[x][y]) { seen[x][y] = true; st.push([x, y]); } } } best = Math.max(best, area); } return best; },
    gen: (r) => [[["0"]], [["11000", "11000", "00100", "00011"]], [["111", "101", "111"]], ...[[5, 5], [40, 40], [150, 150]].map(([a, b]) => [grid01(r, a, b, 0.5)])],
  },
  "v-distinct-island-shapes": {
    hints: ["Two islands have the same shape if one is a translation of the other.", "Record each island's cells relative to its first cell (in scan order).", "Put the normalised shapes in a set."],
    brute: { time: "O(k² · s)", idea: "Compare every pair of islands." }, optimal: { time: "O(h·w)", space: "O(h·w)", idea: "Flood fill + canonical shape strings." },
    ref: function (rows: string[]) { const h = rows.length, w = h ? rows[0].length : 0, seen = rows.map((x) => Array.from(x, () => false)), shapes = new Set<string>(); for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { if (rows[i][j] !== "1" || seen[i][j]) continue; const cells: string[] = []; const st = [[i, j]]; seen[i][j] = true; while (st.length) { const [a, b] = st.pop()!; cells.push(`${a - i},${b - j}`); for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + da, y = b + db; if (x >= 0 && y >= 0 && x < h && y < w && rows[x][y] === "1" && !seen[x][y]) { seen[x][y] = true; st.push([x, y]); } } } shapes.add(cells.sort().join(";")); } return shapes.size; },
    gen: (r) => [[["11000", "11000", "00011", "00011"]], [["11011", "10000", "00001", "11011"]], [["0"]], ...[[6, 6], [30, 30], [100, 100]].map(([a, b]) => [grid01(r, a, b, 0.35)])],
  },
  "v-nearest-zero": {
    hints: ["Start a BFS from every 0 at once.", "Each step outward is one unit of distance.", "Cells are assigned when first reached."],
    brute: { time: "O((hw)²)", idea: "BFS from every cell." }, optimal: { time: "O(h·w)", space: "O(h·w)", idea: "Multi-source BFS." },
    ref: function (grid: number[][]) { const h = grid.length, w = grid[0].length, d: number[][] = grid.map((row) => row.map((v) => (v === 0 ? 0 : -1))); let q: number[][] = []; for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) if (!grid[i][j]) q.push([i, j]); while (q.length) { const nq: number[][] = []; for (const [a, b] of q) for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + da, y = b + db; if (x >= 0 && y >= 0 && x < h && y < w && d[x][y] < 0) { d[x][y] = d[a][b] + 1; nq.push([x, y]); } } q = nq; } return d; },
    gen: (r) => [[[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], [[[0, 0, 0], [0, 1, 0], [1, 1, 1]]], [[[0]]], ...[[5, 5], [30, 30], [100, 100]].map(([a, b]) => { const g = Array.from({ length: a }, () => Array.from({ length: b }, () => (r.next() < 0.3 ? 0 : 1))); g[0][0] = 0; return [g]; })],
  },
  "v-lex-topo-order": {
    hints: ["Kahn's algorithm, but always take the smallest available course.", "A min-heap (or sorted set) of courses with no remaining prerequisites.", "If you can't take all n, return []."],
    brute: { time: "O(n² + e)", idea: "Scan for the smallest available course each step." }, optimal: { time: "O((n + e) log n)", space: "O(n + e)", idea: "Kahn with a min-heap." },
    ref: function (n: number, prereqs: number[][]) { const adj: number[][] = Array.from({ length: n }, () => []), ind = new Array(n).fill(0); for (const [a, b] of prereqs) { adj[b].push(a); ind[a]++; } const avail: number[] = []; for (let i = 0; i < n; i++) if (!ind[i]) avail.push(i); const out: number[] = []; while (avail.length) { avail.sort((x, y) => x - y); const x = avail.shift()!; out.push(x); for (const y of adj[x]) if (--ind[y] === 0) avail.push(y); } return out.length === n ? out : []; },
    gen: (r) => [[4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [2, [[0, 1], [1, 0]]], [3, []], ...[10, 80, 400].flatMap((n) => { const perm = r.shuffle(Array.from({ length: n }, (_, i) => i)); const e: number[][] = []; for (let k = 0; k < n * 2; k++) { const i = r.int(0, n - 2), j = r.int(i + 1, n - 1); e.push([perm[j], perm[i]]); } return [[n, e], [n, [...e, [perm[0], perm[n - 1]]]]]; })],
  },
  "v-largest-component": {
    hints: ["Union-find: union each edge's endpoints.", "Track the size of each root.", "Return the largest size (isolated nodes have size 1)."],
    brute: { time: "O(n · (n + e))", idea: "BFS from every node." }, optimal: { time: "O(n + e·α(n))", space: "O(n)", idea: "Union-find with sizes." },
    ref: function (n: number, edges: number[][]) { const p = Array.from({ length: n }, (_, i) => i), sz = new Array(n).fill(1); const f = (x: number): number => { while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; } return x; }; for (const [a, b] of edges) { const ra = f(a), rb = f(b); if (ra !== rb) { p[ra] = rb; sz[rb] += sz[ra]; } } let best = 0; for (let i = 0; i < n; i++) if (f(i) === i) best = Math.max(best, sz[i]); return best; },
    gen: (r) => [[5, [[0, 1], [1, 2], [3, 4]]], [3, []], [1, []], ...[10, 500, 10000].map((n) => [n, Array.from({ length: Math.floor(n * 0.7) }, () => [r.int(0, n - 1), r.int(0, n - 1)])])],
  },
  "v-min-effort-path": {
    hints: ["The cost of a path is its largest single step (absolute height difference).", "Dijkstra where a path's 'distance' is the max edge so far.", "Or binary-search the effort and BFS with only allowed steps."],
    brute: { time: "O(4^(hw))", idea: "Every path." }, optimal: { time: "O(hw log(hw))", space: "O(hw)", idea: "Dijkstra on max-edge cost." },
    ref: function (heights: number[][]) { const h = heights.length, w = heights[0].length, best = heights.map((row) => row.map(() => Infinity)); best[0][0] = 0; const heap: number[][] = [[0, 0, 0]]; const push = (x: number[]) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; }; while (heap.length) { const [d, i, j] = pop(); if (d > best[i][j]) continue; if (i === h - 1 && j === w - 1) return d; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= h || y >= w) continue; const nd = Math.max(d, Math.abs(heights[x][y] - heights[i][j])); if (nd < best[x][y]) { best[x][y] = nd; push([nd, x, y]); } } } return best[h - 1][w - 1]; },
    gen: (r) => [[[[1, 2, 2], [3, 8, 2], [5, 3, 5]]], [[[1, 2, 1, 1, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 1, 1, 2, 1]]], [[[7]]], ...[[5, 5], [30, 40], [100, 100]].map(([a, b]) => [Array.from({ length: a }, () => r.arr(b, 1, 1000))])],
  },
  "v-subsets-with-dup": {
    hints: ["Sort first so equal values sit together.", "Backtrack; at each depth skip a value equal to the previous one at that depth.", "Each subset is built in ascending order."],
    brute: { time: "O(2ⁿ · n log n)", idea: "Generate all subsets, de-duplicate with a set." }, optimal: { time: "O(2ⁿ · n)", space: "O(n)", idea: "Backtracking with skip-duplicates." },
    ref: function (nums: number[]) { const a = [...nums].sort((x, y) => x - y), out: number[][] = [], cur: number[] = []; const go = (i: number) => { out.push([...cur]); for (let j = i; j < a.length; j++) { if (j > i && a[j] === a[j - 1]) continue; cur.push(a[j]); go(j + 1); cur.pop(); } }; go(0); return out.sort((x, y) => { for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i]; return x.length - y.length; }); },
    gen: (r) => [[[1, 2, 2]], [[0]], [[4, 4, 4, 1, 4]], ...[5, 8, 10].map((n) => [r.arr(n, -2, 3)])],
  },
  "v-permute-unique": {
    hints: ["Sort, and track which positions are used.", "At each depth, skip a value equal to the previous one if that previous one isn't in use.", "That yields each distinct permutation once, in lexicographic order."],
    brute: { time: "O(n! · n)", idea: "All permutations, then de-duplicate." }, optimal: { time: "O(n! · n)", space: "O(n)", idea: "Backtracking with duplicate skipping." },
    ref: function (nums: number[]) { const a = [...nums].sort((x, y) => x - y), used = new Array(a.length).fill(false), out: number[][] = [], cur: number[] = []; const go = () => { if (cur.length === a.length) { out.push([...cur]); return; } for (let i = 0; i < a.length; i++) { if (used[i] || (i > 0 && a[i] === a[i - 1] && !used[i - 1])) continue; used[i] = true; cur.push(a[i]); go(); cur.pop(); used[i] = false; } }; go(); return out; },
    gen: (r) => [[[1, 1, 2]], [[1, 2, 3]], [[5]], ...[4, 6, 7].map((n) => [r.arr(n, 0, 3)])],
  },
  "v-combination-sum-once": {
    hints: ["Each candidate may be used once; the input may have duplicates.", "Sort, backtrack from index i + 1, and skip equal values at the same depth.", "Stop early when the candidate exceeds the remaining target."],
    brute: { time: "O(2ⁿ)", idea: "All subsets, filter by sum, de-duplicate." }, optimal: { time: "O(2ⁿ)", space: "O(n)", idea: "Pruned backtracking." },
    ref: function (candidates: number[], target: number) { const a = [...candidates].sort((x, y) => x - y), out: number[][] = [], cur: number[] = []; const go = (i: number, left: number) => { if (left === 0) { out.push([...cur]); return; } for (let j = i; j < a.length; j++) { if (j > i && a[j] === a[j - 1]) continue; if (a[j] > left) break; cur.push(a[j]); go(j + 1, left - a[j]); cur.pop(); } }; go(0, target); return out; },
    gen: (r) => [[[10, 1, 2, 7, 6, 1, 5], 8], [[2, 5, 2, 1, 2], 5], [[3], 1], ...[8, 14, 20].map((n) => [r.arr(n, 1, 12), r.int(5, 25)])],
  },
  "v-spiral-generate": {
    hints: ["Fill layer by layer: right, down, left, up.", "Shrink the boundaries after each side.", "Stop when the counter passes n²."],
    brute: { time: "O(n²)", idea: "Simulate with a direction vector and a visited check." }, optimal: { time: "O(n²)", space: "O(1) extra", idea: "Boundary simulation." },
    ref: function (n: number) { const m = Array.from({ length: n }, () => new Array(n).fill(0)); let t = 0, b = n - 1, l = 0, rr = n - 1, k = 1; while (t <= b && l <= rr) { for (let j = l; j <= rr; j++) m[t][j] = k++; t++; for (let i = t; i <= b; i++) m[i][rr] = k++; rr--; if (t <= b) { for (let j = rr; j >= l; j--) m[b][j] = k++; b--; } if (l <= rr) { for (let i = b; i >= t; i--) m[i][l] = k++; l++; } } return m; },
    gen: () => [[1], [2], [3], [4], [7], [12], [20]],
  },
  "v-rotate-ccw": {
    hints: ["Counter-clockwise: the last column becomes the first row.", "out[n − 1 − j][i] = matrix[i][j].", "In place: transpose, then reverse each column (or reverse rows, then transpose)."],
    brute: { time: "O(n²)", idea: "Build a new matrix." }, optimal: { time: "O(n²)", space: "O(1)", idea: "Transpose + reverse." },
    ref: function (matrix: number[][]) { const n = matrix.length, out = Array.from({ length: n }, () => new Array(n).fill(0)); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[n - 1 - j][i] = matrix[i][j]; return out; },
    gen: (r) => [[[[1, 2], [3, 4]]], [[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], [[[5]]], ...[4, 10, 50].map((n) => [Array.from({ length: n }, () => r.arr(n, -100, 100))])],
  },
  "v-ordered-coin-ways": {
    hints: ["Order matters now: 1+2 and 2+1 are different.", "Loop amounts outside and coins inside.", "ways[a] += ways[a − coin], modulo 1,000,000,007."],
    brute: { time: "O(kᵃᵐᵒᵘⁿᵗ)", idea: "Recursion over the first coin." }, optimal: { time: "O(k · amount)", space: "O(amount)", idea: "Counting DP (permutation order)." },
    ref: function (coins: number[], amount: number) { const M = 1000000007, w = new Array(amount + 1).fill(0); w[0] = 1; for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a) w[a] = (w[a] + w[a - c]) % M; return w[amount]; },
    gen: (r) => [[[1, 2, 3], 4], [[9], 3], [[1], 0], ...[[3, 50], [6, 1000], [10, 5000]].map(([k, a]) => [r.distinct(k, 1, 30), r.int(0, a)])],
  },
  "v-kth-smallest-pair-sum": {
    hints: ["The smallest sum is a[0] + b[0]; the next candidates move one index forward.", "Use a min-heap of (sum, i, j); start with (i, 0) for every i (or the first k).", "Pop k − 1 times, pushing (i, j + 1)."],
    brute: { time: "O(mn log(mn))", idea: "All sums, sorted." }, optimal: { time: "O(k log k)", space: "O(k)", idea: "Heap frontier (or binary search on the sum)." },
    ref: function (a: number[], b: number[], k: number) { const sums: number[] = []; for (const x of a) for (const y of b) sums.push(x + y); sums.sort((x, y) => x - y); return sums[k - 1]; },
    gen: (r) => [[[1, 7, 11], [2, 4, 6], 3], [[1, 1, 2], [1, 2, 3], 2], [[1], [3], 1], ...[[5, 5], [30, 40], [200, 150]].map(([m, n]) => [r.arr(m, -100, 100).sort((x, y) => x - y), r.arr(n, -100, 100).sort((x, y) => x - y), r.int(1, m * n)])],
  },
  "v-rearrange-k-apart": {
    hints: ["The most frequent character decides feasibility.", "With max count f and t characters tied at f, you need (f − 1)·k + t ≤ n.", "For k ≤ 1 any string works."],
    brute: { time: "O(n!)", idea: "Try permutations." }, optimal: { time: "O(n)", space: "O(26)", idea: "Counting bound (constructive version: greedy with a max-heap and a wait queue)." },
    ref: function (s: string, k: number) { if (k <= 1) return true; const c = new Map<string, number>(); for (const ch of s) c.set(ch, (c.get(ch) ?? 0) + 1); const vals = [...c.values()]; const f = Math.max(0, ...vals), t = vals.filter((v) => v === f).length; return (f - 1) * k + t <= s.length; },
    gen: (r) => [["aabbcc", 3], ["aaabc", 3], ["aaadbbcc", 2], ["", 2], ...[10, 100, 2000].flatMap((n) => [[r.str(n, "abcd"), r.int(1, 6)], [r.str(n, "aaab"), r.int(1, 4)]])],
  },
  "v-count-valid-starts": {
    hints: ["A start works if the running tank never goes negative over a full lap.", "Double the array and use prefix sums with a sliding minimum…", "…or simulate from each start in O(n) with prefix sums and a monotonic deque."],
    brute: { time: "O(n²)", idea: "Simulate a lap from every start." }, optimal: { time: "O(n)", space: "O(n)", idea: "Prefix sums over the doubled array + sliding-window minimum." },
    ref: function (gas: number[], cost: number[]) { const n = gas.length; let count = 0; for (let s = 0; s < n; s++) { let tank = 0, ok = true; for (let k = 0; k < n; k++) { const i = (s + k) % n; tank += gas[i] - cost[i]; if (tank < 0) { ok = false; break; } } if (ok) count++; } return count; },
    gen: (r) => [[[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]], [[2, 3, 4], [3, 4, 3]], [[5], [5]], ...[10, 300, 1500].map((n) => [r.arr(n, 0, 10), r.arr(n, 0, 10)])],
  },
};
void lexSort;
