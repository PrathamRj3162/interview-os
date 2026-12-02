import type { Solution } from "../solutions";
import type { Rng } from "../rng";

/** Follow-up variants, batch C: follow-ups of the OA-style problems (several Hard). */
const sizes = [8, 60, 800, 4000];
const ivs = (r: Rng, n: number, lo: number, hi: number, maxLen: number) => Array.from({ length: n }, () => { const s = r.int(lo, hi - 1); return [s, Math.min(hi, s + r.int(1, maxLen))]; });
const grid = (r: Rng, h: number, w: number, p: number) => Array.from({ length: h }, () => Array.from({ length: w }, () => (r.next() < p ? "1" : "0")).join(""));

export const VARIANTS_C_SOL: Record<string, Solution> = {
  "v-pairs-within-capacity": {
    hints: ["Sort the weights.", "With two pointers, if w[l] + w[r] ≤ k then every partner between l and r works with l.", "Add r − l and move l; otherwise move r."],
    brute: { time: "O(n²)", idea: "Every pair." }, optimal: { time: "O(n log n)", space: "O(1)", idea: "Sort + two pointers counting." },
    ref: function (weights: number[], k: number) { const a = [...weights].sort((x, y) => x - y); let l = 0, h = a.length - 1, c = 0; while (l < h) { if (a[l] + a[h] <= k) { c += h - l; l++; } else h--; } return c; },
    gen: (r) => [[[1, 2, 3, 4], 5], [[5, 5], 9], [[1], 10], ...sizes.map((n) => [r.arr(n, 1, 100), r.int(2, 150)])],
  },
  "v-streak-one-gap": {
    hints: ["Work on the sorted distinct days.", "A window of distinct days is fixable if it has at most one missing day inside.", "With no gap inside, the extra day extends an end; with one gap, it fills the gap."],
    brute: { time: "O(n²)", idea: "Try inserting each candidate day and recompute the streak." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Sliding window over sorted distinct days." },
    ref: function (days: number[]) { const d = [...new Set(days)].sort((a, b) => a - b); if (!d.length) return 0; let l = 0, best = 0; for (let r = 0; r < d.length; r++) { while (d[r] - d[l] + 1 - (r - l + 1) > 1) l++; const span = d[r] - d[l] + 1, missing = span - (r - l + 1); best = Math.max(best, missing === 1 ? span : span + 1); } return best; },
    gen: (r) => [[[]], [[1, 2, 4, 5]], [[1, 2, 3]], [[1, 4, 7]], ...sizes.map((n) => [r.arr(n, 1, n * 2)])],
  },
  "v-longest-free-block": {
    hints: ["Merge the meetings first.", "Free blocks are the gaps between merged meetings, plus before the first and after the last.", "Return the longest gap (in minutes)."],
    brute: { time: "O(1440 · n)", idea: "Mark minutes, scan for the longest free run." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Sort, merge, measure gaps." },
    ref: function (meetings: number[][]) { const m = meetings.map((x) => [x[0], x[1]]).sort((a, b) => a[0] - b[0]); let prevEnd = 0, best = 0; for (const [s, e] of m) { if (s > prevEnd) best = Math.max(best, s - prevEnd); prevEnd = Math.max(prevEnd, e); } return Math.max(best, 1440 - prevEnd); },
    gen: (r) => [[[]], [[[540, 600], [570, 660], [700, 720]]], [[[0, 1440]]], ...[5, 50, 3000].map((n) => [ivs(r, n, 0, 1440, 90)])],
  },
  "v-busiest-window-start": {
    hints: ["Same sliding sum as before.", "Remember where the best window starts.", "Only replace it when a later window is strictly better (earliest wins ties)."],
    brute: { time: "O(n·k)", idea: "Sum every window." }, optimal: { time: "O(n)", space: "O(1)", idea: "Sliding window + argmax." },
    ref: function (orders: number[], k: number) { let s = 0; for (let i = 0; i < k; i++) s += orders[i]; let best = s, at = 0; for (let i = k; i < orders.length; i++) { s += orders[i] - orders[i - k]; if (s > best) { best = s; at = i - k + 1; } } return at; },
    gen: (r) => [[[4, 0, 9, 1, 1, 8], 2], [[1, 1, 1], 2], [[3], 1], ...sizes.map((n) => [r.arr(n, 0, 100), r.int(1, n)])],
  },
  "v-shortest-batch-negatives": {
    hints: ["With negative weights the window trick breaks: shrinking may increase the sum.", "Use prefix sums: you want the latest i < j with P[j] − P[i] ≥ target.", "Keep a deque of indices with increasing prefix sums; pop from the front while it satisfies the target."],
    brute: { time: "O(n²)", idea: "Every start, extend." }, optimal: { time: "O(n)", space: "O(n)", idea: "Monotonic deque over prefix sums." },
    ref: function (nums: number[], target: number) { const n = nums.length, P = [0]; for (const x of nums) P.push(P[P.length - 1] + x); const dq: number[] = []; let head = 0, best = Infinity; for (let j = 0; j <= n; j++) { while (dq.length > head && P[j] - P[dq[head]] >= target) { best = Math.min(best, j - dq[head]); head++; } while (dq.length > head && P[dq[dq.length - 1]] >= P[j]) dq.pop(); dq.push(j); } return best === Infinity ? -1 : best; },
    gen: (r) => [[[1], 1], [[1, 2], 4], [[2, -1, 2], 3], ...sizes.map((n) => [r.arr(n, -30, 50), r.int(1, 300)])],
  },
  "v-exactly-k-distinct": {
    hints: ["'Exactly k' = 'at most k' − 'at most k − 1'.", "Counting windows with at most k distinct: for each right end, add the window length.", "Two sliding-window passes."],
    brute: { time: "O(n²)", idea: "Every start, extend while counting distinct." }, optimal: { time: "O(n)", space: "O(alphabet)", idea: "atMost(k) − atMost(k − 1)." },
    ref: function (s: string, k: number) { const atMost = (m: number) => { if (m < 0) return 0; const c = new Map<string, number>(); let l = 0, tot = 0; for (let r = 0; r < s.length; r++) { c.set(s[r], (c.get(s[r]) ?? 0) + 1); while (c.size > m) { const x = s[l++]; const v = c.get(x)! - 1; if (v) c.set(x, v); else c.delete(x); } tot += r - l + 1; } return tot; }; return atMost(k) - atMost(k - 1); },
    gen: (r) => [["pqpqs", 2], ["aabab", 3], ["abc", 1], ...sizes.map((n) => [r.str(n, "abcde"), r.int(1, 4)])],
  },
  "v-split-min-agents": {
    hints: ["Greedy: fill an agent until the next job wouldn't fit under the cap.", "If any single job exceeds the cap, it's impossible.", "Count how many agents you open."],
    brute: { time: "O(2ⁿ)", idea: "Try every cut." }, optimal: { time: "O(n)", space: "O(1)", idea: "Greedy filling." },
    ref: function (jobs: number[], cap: number) { let agents = 1, cur = 0; for (const j of jobs) { if (j > cap) return -1; if (cur + j > cap) { agents++; cur = 0; } cur += j; } return agents; },
    gen: (r) => [[[7, 2, 5, 10, 8], 18], [[1, 2, 3], 2], [[4], 4], ...sizes.map((n) => [r.arr(n, 1, 100), r.int(50, 400)])],
  },
  "v-cluster-perimeter": {
    hints: ["Each rack contributes 4 edges.", "Every pair of adjacent racks shares an edge that isn't on the perimeter.", "Perimeter = 4 · racks − 2 · adjacent pairs."],
    brute: { time: "O(h·w)", idea: "For each rack, count sides facing empty floor or the boundary." }, optimal: { time: "O(h·w)", space: "O(1)", idea: "Count racks and right/down neighbours." },
    ref: function (rows: string[]) { let cells = 0, adj = 0; for (let i = 0; i < rows.length; i++) for (let j = 0; j < rows[i].length; j++) { if (rows[i][j] !== "1") continue; cells++; if (j + 1 < rows[i].length && rows[i][j + 1] === "1") adj++; if (i + 1 < rows.length && rows[i + 1][j] === "1") adj++; } return 4 * cells - 2 * adj; },
    gen: (r) => [[["0"]], [["0100", "1110", "0100", "1100"]], [["1"]], ...[[5, 5], [40, 40], [200, 200]].map(([a, b]) => [grid(r, a, b, 0.5)])],
  },
  "v-cheapest-route-any": {
    hints: ["No stop limit now, and prices are positive.", "That's plain Dijkstra from src.", "Return −1 if dst is never reached."],
    brute: { time: "O(n · e)", idea: "Bellman-Ford." }, optimal: { time: "O(e log n)", space: "O(n + e)", idea: "Dijkstra." },
    ref: function (n: number, flights: number[][], src: number, dst: number) { const adj: number[][][] = Array.from({ length: n }, () => []); for (const [a, b, p] of flights) adj[a].push([b, p]); const dist = new Array(n).fill(Infinity); dist[src] = 0; const done = new Array(n).fill(false); for (let it = 0; it < n; it++) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0) break; done[u] = true; for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w; } return dist[dst] === Infinity ? -1 : dist[dst]; },
    gen: (r) => [[3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2], [2, [], 0, 1], [4, [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 10]], 0, 3], ...[8, 60, 300].map((n) => { const e: number[][] = []; const seen = new Set<string>(); while (e.length < n * 3) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a === b || seen.has(`${a},${b}`)) continue; seen.add(`${a},${b}`); e.push([a, b, r.int(1, 1000)]); } return [n, e, 0, n - 1]; })],
  },
  "v-cooldown-fixed-order": {
    hints: ["Order is fixed now; you can only add idle time.", "Remember the last time each job type ran.", "Each job runs at max(now + 1, last[type] + n + 1)."],
    brute: { time: "O(total)", idea: "Simulate unit by unit." }, optimal: { time: "O(len)", space: "O(26)", idea: "Track last run time per type." },
    ref: function (jobs: string, n: number) { const last = new Map<string, number>(); let t = 0; for (const c of jobs) { t = Math.max(t + 1, (last.get(c) ?? -Infinity) + n + 1); last.set(c, t); } return t; },
    gen: (r) => [["ABAB", 2], ["AAA", 1], ["ABC", 5], ...sizes.map((n) => [r.str(n, "ABCDE"), r.int(0, 6)])],
  },
  "v-common-free-slots": {
    hints: ["Merge both calendars' busy times together.", "Free gaps between merged busy blocks (within 0–1440) are common free time.", "Keep gaps of at least d minutes."],
    brute: { time: "O(1440)", idea: "Mark every busy minute for both people." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Merge all intervals, then take long-enough gaps." },
    ref: function (a: number[][], b: number[][], d: number) { const m = [...a, ...b].map((x) => [x[0], x[1]]).sort((x, y) => x[0] - y[0]); const out: number[][] = []; let prev = 0; for (const [s, e] of m) { if (s - prev >= d) out.push([prev, s]); prev = Math.max(prev, e); } if (1440 - prev >= d) out.push([prev, 1440]); return out; },
    gen: (r) => [[[[540, 600]], [[570, 660], [900, 960]], 30], [[], [], 60], [[[0, 1440]], [], 1], ...[4, 20, 200].map((n) => [ivs(r, n, 0, 1440, 60), ivs(r, n, 0, 1440, 60), r.int(5, 60)])],
  },
  "v-limited-coin-ways": {
    hints: ["Each denomination now has a limited count.", "Process one denomination at a time: ways[a] = Σ over t = 0..count of old[a − t·value].", "A sliding window sum over a, a − v, a − 2v, … makes each denomination O(amount)."],
    brute: { time: "O(amount · Σ counts)", idea: "Triple loop over amount and how many of each coin." }, optimal: { time: "O(k · amount)", space: "O(amount)", idea: "Bounded knapsack with residue-class window sums." },
    ref: function (amount: number, coins: number[][]) { const M = 1000000007; let w = new Array(amount + 1).fill(0); w[0] = 1; for (const [v, c] of coins) { const nw = new Array(amount + 1).fill(0); for (let a = 0; a <= amount; a++) { let s = 0; for (let t = 0; t <= c && t * v <= a; t++) s = (s + w[a - t * v]) % M; nw[a] = s; } w = nw; } return w[amount]; },
    gen: (r) => [[5, [[1, 2], [2, 2]]], [10, [[5, 1], [2, 3]]], [0, [[3, 1]]], ...[[50, 4], [300, 6], [800, 8]].map(([a, k]) => [r.int(0, a), r.distinct(k, 1, 40).map((v) => [v, r.int(1, 10)])])],
  },
  "v-max-tips-circle": {
    hints: ["The first and last houses are neighbours now.", "Solve the line twice: without the first house, and without the last.", "Take the better of the two (a single house is its own answer)."],
    brute: { time: "O(2ⁿ)", idea: "Every valid subset on the circle." }, optimal: { time: "O(n)", space: "O(1)", idea: "Two linear house-robber passes." },
    ref: function (tips: number[]) { const line = (xs: number[]) => { let a = 0, b = 0; for (const x of xs) { const c = Math.max(b, a + x); a = b; b = c; } return b; }; if (tips.length === 1) return tips[0]; return Math.max(line(tips.slice(1)), line(tips.slice(0, -1))); },
    gen: (r) => [[[2, 3, 2]], [[1, 2, 3, 1]], [[7]], ...sizes.map((n) => [r.arr(n, 0, 1000)])],
  },
  "v-weighted-edit": {
    hints: ["Same DP over prefixes as edit distance.", "Each move now has its own cost: insert, delete, replace.", "A matching character costs nothing."],
    brute: { time: "O(3^(m+n))", idea: "Recursion over the three moves." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "Weighted edit-distance DP." },
    ref: function (a: string, b: string, ins: number, del: number, rep: number) { let prev = Array.from({ length: b.length + 1 }, (_, j) => j * ins); for (let i = 1; i <= a.length; i++) { const cur = [i * del]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + del, cur[j - 1] + ins, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : rep)); prev = cur; } return prev[b.length]; },
    gen: (r) => [["horse", "ros", 1, 1, 1], ["abc", "adc", 1, 1, 5], ["", "ab", 3, 1, 1], ...[[10, 12], [200, 150], [800, 800]].map(([m, n]) => [r.str(m, "ABCD"), r.str(n, "ABCD"), r.int(1, 5), r.int(1, 5), r.int(1, 9)])],
  },
  "v-longest-common-substring": {
    hints: ["Contiguous now: a mismatch resets the run.", "dp[i][j] = a[i−1] = b[j−1] ? dp[i−1][j−1] + 1 : 0.", "Track the maximum (a rolling row is enough)."],
    brute: { time: "O(m·n·min)", idea: "Every pair of starts, extend." }, optimal: { time: "O(m·n)", space: "O(n)", idea: "DP on suffix match lengths." },
    ref: function (a: string, b: string) { let prev = new Array(b.length + 1).fill(0), best = 0; for (let i = 1; i <= a.length; i++) { const cur = new Array(b.length + 1).fill(0); for (let j = 1; j <= b.length; j++) if (a[i - 1] === b[j - 1]) { cur[j] = prev[j - 1] + 1; best = Math.max(best, cur[j]); } prev = cur; } return best; },
    gen: (r) => [["abcdxyz", "xyzabcd"], ["abc", "def"], ["", "a"], ...[[20, 15], [300, 300], [1500, 1500]].map(([m, n]) => [r.str(m, "LRUD"), r.str(n, "LRUD")])],
  },
  "v-kth-closest-distance": {
    hints: ["Work with squared distances (integers).", "Sort them, or use a max-heap of size k.", "Return the k-th smallest squared distance."],
    brute: { time: "O(n log n)", idea: "Sort all distances." }, optimal: { time: "O(n) average", space: "O(n)", idea: "Quickselect (or a size-k heap)." },
    ref: function (hubs: number[][], k: number) { return hubs.map((p) => p[0] * p[0] + p[1] * p[1]).sort((a, b) => a - b)[k - 1]; },
    gen: (r) => [[[[1, 3], [-2, 2]], 1], [[[3, 3], [5, -1], [-2, 4]], 2], [[[0, 0]], 1], ...sizes.map((n) => [Array.from({ length: n }, () => [r.int(-1000, 1000), r.int(-1000, 1000)]), r.int(1, n)])],
  },
  "v-best-segment-length-limit": {
    hints: ["Segment sum = P[j] − P[i] with j − i ≤ L.", "For each j, you want the minimum P[i] over the last L prefix positions.", "A monotonic deque gives that sliding minimum."],
    brute: { time: "O(n·L)", idea: "Every end, every allowed start." }, optimal: { time: "O(n)", space: "O(n)", idea: "Prefix sums + sliding-window minimum." },
    ref: function (profit: number[], L: number) { const n = profit.length, P = [0]; for (const x of profit) P.push(P[P.length - 1] + x); const dq: number[] = [0]; let head = 0, best = -Infinity; for (let j = 1; j <= n; j++) { while (dq[head] < j - L) head++; best = Math.max(best, P[j] - P[dq[head]]); while (dq.length > head && P[dq[dq.length - 1]] >= P[j]) dq.pop(); dq.push(j); } return best; },
    gen: (r) => [[[1, -2, 3, 10, -4, 7, 2, -5], 3], [[-3, -1, -2], 2], [[5], 1], ...sizes.map((n) => [r.arr(n, -50, 50), r.int(1, Math.max(1, n >> 2))])],
  },
  "v-previous-smaller": {
    hints: ["Mirror of the next-greater problem: look left for a smaller value.", "Keep a stack of indices with increasing prices.", "Pop while the top is ≥ today; the remaining top is the answer."],
    brute: { time: "O(n²)", idea: "Scan left from each day." }, optimal: { time: "O(n)", space: "O(n)", idea: "Monotonic stack." },
    ref: function (prices: number[]) { const out: number[] = [], st: number[] = []; for (let i = 0; i < prices.length; i++) { while (st.length && prices[st[st.length - 1]] >= prices[i]) st.pop(); out.push(st.length ? st[st.length - 1] : -1); st.push(i); } return out; },
    gen: (r) => [[[3, 7, 1, 7, 8, 4]], [[5, 5, 5]], [[1]], ...sizes.map((n) => [r.arr(n, 1, 100)])],
  },
  "v-no-adjacent-ones": {
    hints: ["Strings of length i ending in 0 and ending in 1 behave differently.", "end0[i] = end0[i−1] + end1[i−1]; end1[i] = end0[i−1].", "That's Fibonacci; take it modulo 1,000,000,007."],
    brute: { time: "O(2ⁿ · n)", idea: "Enumerate all strings." }, optimal: { time: "O(n)", space: "O(1)", idea: "Two-state DP." },
    ref: function (n: number) { const M = 1000000007; let z = 1, o = 1; for (let i = 2; i <= n; i++) { const nz = (z + o) % M; o = z; z = nz; } return (z + o) % M; },
    gen: (r) => [[1], [2], [3], [10], ...[100, 10000, 100000].map((n) => [r.int(1, n)])],
  },
  "v-reachable-passwords": {
    hints: ["Same graph as before: words one letter apart are neighbours.", "BFS from the start word over the allowed list.", "Count the allowed words you reach (the start itself counts only if it's in the list)."],
    brute: { time: "O(n² · L)", idea: "Build the whole graph by pairwise comparison, then BFS." }, optimal: { time: "O(n · L · 26)", space: "O(n · L)", idea: "BFS with generated neighbours." },
    ref: function (start: string, words: string[]) { const dict = new Set(words); const seen = new Set([start]); let q = [start]; while (q.length) { const nq: string[] = []; for (const w of q) for (let i = 0; i < w.length; i++) for (let c = 97; c < 123; c++) { const x = w.slice(0, i) + String.fromCharCode(c) + w.slice(i + 1); if (dict.has(x) && !seen.has(x)) { seen.add(x); nq.push(x); } } q = nq; } return [...seen].filter((w) => dict.has(w)).length; },
    gen: (r) => [["hit", ["hot", "dot", "dog", "lot", "log", "cog"]], ["abc", ["xyz"]], ["aa", ["aa", "ab", "bb"]], ...[30, 400, 2000].map((n) => [r.str(3, "abcd"), [...new Set(Array.from({ length: n }, () => r.str(3, "abcd")))]])],
  },
  "v-maximal-square": {
    hints: ["side[i][j] = size of the largest all-'1' square with its bottom-right at (i, j).", "side[i][j] = 1 + min(top, left, top-left) when the cell is '1'.", "Return the largest side squared."],
    brute: { time: "O((hw)²)", idea: "Try every top-left and size." }, optimal: { time: "O(h·w)", space: "O(w)", idea: "Square DP." },
    ref: function (rows: string[]) { const w = rows[0].length; let prev = new Array(w + 1).fill(0), best = 0; for (const row of rows) { const cur = new Array(w + 1).fill(0); for (let j = 1; j <= w; j++) if (row[j - 1] === "1") { cur[j] = 1 + Math.min(prev[j], cur[j - 1], prev[j - 1]); best = Math.max(best, cur[j]); } prev = cur; } return best * best; },
    gen: (r) => [[["10100", "10111", "11111", "10010"]], [["0"]], [["11", "11"]], ...[[6, 6], [50, 60], [200, 200]].map(([a, b]) => [grid(r, a, b, 0.75)])],
  },
  "v-water-per-cell": {
    hints: ["Water above cell i = min(tallest on the left, tallest on the right) − h[i].", "Precompute prefix maxima and suffix maxima.", "Never negative."],
    brute: { time: "O(n²)", idea: "Scan both directions from each cell." }, optimal: { time: "O(n)", space: "O(n)", idea: "Prefix and suffix maxima." },
    ref: function (h: number[]) { const n = h.length, L = new Array(n), R = new Array(n); for (let i = 0; i < n; i++) L[i] = Math.max(i ? L[i - 1] : 0, h[i]); for (let i = n - 1; i >= 0; i--) R[i] = Math.max(i < n - 1 ? R[i + 1] : 0, h[i]); return h.map((x, i) => Math.min(L[i], R[i]) - x); },
    gen: (r) => [[[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], [[4, 2, 0, 3, 2, 5]], [[3]], ...sizes.map((n) => [r.arr(n, 0, 100)])],
  },
  "v-first-negative-window": {
    hints: ["Keep a queue of indices of negative values in the current window.", "Drop indices that slid out from the front.", "The front is the answer for the window (0 if the queue is empty)."],
    brute: { time: "O(n·k)", idea: "Scan each window." }, optimal: { time: "O(n)", space: "O(k)", idea: "Queue of negative positions." },
    ref: function (nums: number[], k: number) { const q: number[] = [], out: number[] = []; let head = 0; for (let i = 0; i < nums.length; i++) { if (nums[i] < 0) q.push(i); while (q.length > head && q[head] <= i - k) head++; if (i >= k - 1) out.push(q.length > head ? nums[q[head]] : 0); } return out; },
    gen: (r) => [[[12, -1, -7, 8, -15, 30, 16, 28], 3], [[1, 2, 3], 2], [[-5], 1], ...sizes.map((n) => [r.arr(n, -50, 50), r.int(1, Math.min(n, 100))])],
  },
  "v-min-window-subsequence": {
    hints: ["Now t's letters must appear in order (as a subsequence), not just be present.", "Scan forward to find a window end where t is matched; then scan backward to find the latest start.", "Repeat from start + 1; keep the shortest (leftmost on ties)."],
    brute: { time: "O(n² · m)", idea: "Check every substring." }, optimal: { time: "O(n · m)", space: "O(1)", idea: "Forward match + backward shrink." },
    ref: function (s: string, t: string) { let best = "", i = 0; while (i < s.length) { let j = 0; while (i < s.length) { if (s[i] === t[j]) { j++; if (j === t.length) break; } i++; } if (i === s.length) break; const end = i; j = t.length - 1; while (j >= 0) { if (s[i] === t[j]) j--; i--; } i++; if (!best || end - i + 1 < best.length) best = s.slice(i, end + 1); i++; } return best; },
    gen: (r) => [["abcdebdde", "bde"], ["jmeqksfrsdcmsiwvaovztaqenprpvnbstl", "u"], ["aaa", "aa"], ...[[50, 3], [800, 4], [4000, 5]].map(([n, m]) => [r.str(n, "abcdef"), r.str(m, "abcdef")])],
  },
  "v-longest-bitonic": {
    hints: ["A bitonic sequence rises strictly, then falls strictly (either part may be empty).", "Compute LIS ending at each i (from the left) and LDS starting at each i (from the right).", "Answer = max over i of inc[i] + dec[i] − 1."],
    brute: { time: "O(2ⁿ)", idea: "Every subsequence." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Two LIS passes (O(n²) DP also works here)." },
    ref: function (v: number[]) { const n = v.length; if (!n) return 0; const inc = new Array(n).fill(1), dec = new Array(n).fill(1); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (v[j] < v[i]) inc[i] = Math.max(inc[i], inc[j] + 1); for (let i = n - 1; i >= 0; i--) for (let j = n - 1; j > i; j--) if (v[j] < v[i]) dec[i] = Math.max(dec[i], dec[j] + 1); let best = 0; for (let i = 0; i < n; i++) best = Math.max(best, inc[i] + dec[i] - 1); return best; },
    gen: (r) => [[[1, 11, 2, 10, 4, 5, 2, 1]], [[12, 11, 40, 5, 3, 1]], [[]], ...[10, 100, 1000, 2000].map((n) => [r.arr(n, -1000, 1000)])],
  },
  "v-two-gigs": {
    hints: ["Pick at most two non-overlapping gigs (touching is allowed).", "Sort by start; precompute, from the right, the best single pay starting at or after each position.", "For each gig, add the best gig starting at or after its end (binary search)."],
    brute: { time: "O(n²)", idea: "Every pair." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Sort + suffix maxima + binary search." },
    ref: function (start: number[], end: number[], pay: number[]) { const idx = start.map((_, i) => i).sort((a, b) => start[a] - start[b]); const n = idx.length, suf = new Array(n + 1).fill(0); for (let k = n - 1; k >= 0; k--) suf[k] = Math.max(suf[k + 1], pay[idx[k]]); let best = 0; for (let i = 0; i < n; i++) { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (start[idx[m]] >= end[i]) hi = m; else lo = m + 1; } best = Math.max(best, pay[i] + suf[lo]); } return best; },
    gen: (r) => [[[1, 3, 2], [3, 4, 4], [2, 3, 2]], [[1, 1], [5, 5], [7, 3]], [[1], [2], [5]], ...sizes.map((n) => { const s = r.arr(n, 0, n * 3); return [s, s.map((x) => x + r.int(1, 30)), r.arr(n, 1, 1000)]; })],
  },
};
