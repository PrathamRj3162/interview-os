import type { Solution } from "../solutions";
import type { Rng } from "../rng";

/** Follow-up variants, batch A: reference solutions (self-contained) and seeded hidden-test generators. */
const sizes = [6, 40, 600, 3000];
const ivs = (r: Rng, n: number, span: number, maxLen: number) => Array.from({ length: n }, () => { const s = r.int(0, span); return [s, s + r.int(1, maxLen)]; });

export const VARIANTS_A_SOL: Record<string, Solution> = {
  "v-top-k-ordered": {
    hints: ["Count each value first.", "Order by count (high first), then by value (low first).", "Sorting the distinct values works; a heap of size k is the O(n log k) version."],
    brute: { time: "O(n²)", idea: "Recount each value by scanning." }, optimal: { time: "O(n + d log d)", space: "O(d)", idea: "Hash-map counts, then a sort with the tie-break." },
    ref: function (nums: number[], k: number) { const c = new Map<number, number>(); for (const x of nums) c.set(x, (c.get(x) ?? 0) + 1); return [...c.keys()].sort((a, b) => c.get(b)! - c.get(a)! || a - b).slice(0, k); },
    gen: (r) => [[[1, 1, 1, 2, 2, 3], 2], [[4, 4, 1, 1], 1], [[7], 1], ...sizes.map((n) => { const a = r.arr(n, -20, 20); return [a, r.int(1, new Set(a).size)]; })],
  },
  "v-longest-run": {
    hints: ["Only a value with no predecessor can start a run.", "Use a set and walk upward from each start.", "Track the best run's start and end; on ties keep the smaller start."],
    brute: { time: "O(n log n)", idea: "Sort, de-duplicate, scan runs." }, optimal: { time: "O(n)", space: "O(n)", idea: "Hash set with run starts." },
    ref: function (nums: number[]) { const s = new Set(nums); let bs = 0, be = -1; for (const d of s) { if (s.has(d - 1)) continue; let e = d; while (s.has(e + 1)) e++; if (e - d > be - bs || (e - d === be - bs && d < bs)) { bs = d; be = e; } } return be < bs ? [] : [bs, be]; },
    gen: (r) => [[[]], [[100, 4, 200, 1, 3, 2]], [[5, 1, 9]], ...sizes.map((n) => [r.arr(n, -n, n)])],
  },
  "v-max-subarray-range": {
    hints: ["Prefix sums give any segment's sum in O(1).", "Keep the smallest prefix seen so far (and where it was).", "On ties prefer the earlier start, then the shorter segment."],
    brute: { time: "O(n²)", idea: "Try every [l, r]." }, optimal: { time: "O(n)", space: "O(1)", idea: "Kadane with index tracking and the tie rules." },
    ref: function (nums: number[]) { let best = -Infinity, bl = 0, br = 0; for (let l = 0; l < nums.length; l++) { let s = 0; for (let r = l; r < nums.length; r++) { s += nums[r]; if (s > best) { best = s; bl = l; br = r; } } } return [bl, br]; },
    gen: (r) => [[[-2, 1, -3, 4, -1, 2, 1, -5, 4]], [[-3, -1, -2]], [[1, -1, 1]], ...[6, 40, 300, 1500].map((n) => [r.arr(n, -50, 50)])],
  },
  "v-max-circular-subarray": {
    hints: ["Either the best segment doesn't wrap (plain Kadane) or it does.", "A wrapping segment = total − (minimum non-wrapping segment).", "If every value is negative, the wrap formula gives an empty segment — use plain Kadane then."],
    brute: { time: "O(n²)", idea: "Try every start and length." }, optimal: { time: "O(n)", space: "O(1)", idea: "Max of Kadane-max and total − Kadane-min." },
    ref: function (nums: number[]) { let mx = -Infinity, mn = Infinity, cmx = 0, cmn = 0, tot = 0; for (const x of nums) { cmx = Math.max(x, cmx + x); mx = Math.max(mx, cmx); cmn = Math.min(x, cmn + x); mn = Math.min(mn, cmn); tot += x; } return mx < 0 ? mx : Math.max(mx, tot - mn); },
    gen: (r) => [[[5, -3, 5]], [[-3, -2, -3]], [[1, -2, 3, -2]], ...sizes.map((n) => [r.arr(n, -100, 100)])],
  },
  "v-three-sum-closest": {
    hints: ["Sort first.", "Fix one value and move two pointers on the rest.", "Track the closest sum; on equal distance keep the smaller sum."],
    brute: { time: "O(n³)", idea: "Every triple." }, optimal: { time: "O(n²)", space: "O(1)", idea: "Sort + two pointers per anchor." },
    ref: function (nums: number[], target: number) { const a = [...nums].sort((x, y) => x - y); let best = a[0] + a[1] + a[2]; for (let i = 0; i < a.length - 2; i++) { let l = i + 1, h = a.length - 1; while (l < h) { const s = a[i] + a[l] + a[h]; const d = Math.abs(s - target), bd = Math.abs(best - target); if (d < bd || (d === bd && s < best)) best = s; if (s < target) l++; else if (s > target) h--; else return s; } } return best; },
    gen: (r) => [[[-1, 2, 1, -4], 1], [[0, 0, 0], 1], [[1, 1, 1, 0], -100], ...[6, 40, 300, 800].map((n) => [r.arr(n, -1000, 1000), r.int(-3000, 3000)])],
  },
  "v-two-sum-less-than-k": {
    hints: ["Sort, then two pointers from both ends.", "If the pair's sum is below k, it's a candidate; move the left pointer up.", "Otherwise move the right pointer down. Return −1 if no pair works."],
    brute: { time: "O(n²)", idea: "Every pair." }, optimal: { time: "O(n log n)", space: "O(1)", idea: "Sort + two pointers." },
    ref: function (nums: number[], k: number) { const a = [...nums].sort((x, y) => x - y); let l = 0, h = a.length - 1, best = -1; while (l < h) { const s = a[l] + a[h]; if (s < k) { best = Math.max(best, s); l++; } else h--; } return best; },
    gen: (r) => [[[34, 23, 1, 24, 75, 33, 54, 8], 60], [[10, 20, 30], 15], [[1, 1], 3], ...sizes.map((n) => [r.arr(n, 1, 1000), r.int(2, 2000)])],
  },
  "v-at-most-twice": {
    hints: ["Window with counts; it's valid while no character appears more than twice.", "When a count reaches three, shrink from the left until it's two again.", "Track the best window length."],
    brute: { time: "O(n²)", idea: "Every start, extend while valid." }, optimal: { time: "O(n)", space: "O(alphabet)", idea: "Sliding window with counts." },
    ref: function (s: string) { const c = new Map<string, number>(); let l = 0, best = 0; for (let r = 0; r < s.length; r++) { c.set(s[r], (c.get(s[r]) ?? 0) + 1); while (c.get(s[r])! > 2) { c.set(s[l], c.get(s[l])! - 1); l++; } best = Math.max(best, r - l + 1); } return best; },
    gen: (r) => [[""], ["aaaa"], ["bcbbbcba"], ...sizes.map((n) => [r.str(n, "abcde")])],
  },
  "v-longest-ones-k-flips": {
    hints: ["A window is valid while it contains at most k zeros.", "Grow on the right; shrink from the left when zeros exceed k.", "The answer is the largest valid window."],
    brute: { time: "O(n²)", idea: "Every start." }, optimal: { time: "O(n)", space: "O(1)", idea: "Sliding window counting zeros." },
    ref: function (nums: number[], k: number) { let l = 0, z = 0, best = 0; for (let r = 0; r < nums.length; r++) { if (nums[r] === 0) z++; while (z > k) { if (nums[l] === 0) z--; l++; } best = Math.max(best, r - l + 1); } return best; },
    gen: (r) => [[[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2], [[0, 0, 0], 0], [[0, 0, 1], 5], ...sizes.map((n) => [r.arr(n, 0, 1), r.int(0, Math.max(1, Math.floor(n / 5)))])],
  },
  "v-smallest-distinct-window": {
    hints: ["First count how many distinct characters the string has.", "Find the smallest window that contains all of them (sliding window).", "Shrink while the window still has every distinct character."],
    brute: { time: "O(n²)", idea: "Every start, extend until all appear." }, optimal: { time: "O(n)", space: "O(alphabet)", idea: "Sliding window with a 'have' counter." },
    ref: function (s: string) { const need = new Set(s).size; if (!need) return 0; const c = new Map<string, number>(); let have = 0, l = 0, best = Infinity; for (let r = 0; r < s.length; r++) { c.set(s[r], (c.get(s[r]) ?? 0) + 1); if (c.get(s[r]) === 1) have++; while (have === need) { best = Math.min(best, r - l + 1); c.set(s[l], c.get(s[l])! - 1); if (c.get(s[l]) === 0) have--; l++; } } return best; },
    gen: (r) => [[""], ["aabcbcdbca"], ["aaaa"], ...sizes.map((n) => [r.str(n, "abcdefg")])],
  },
  "v-longest-within-limit": {
    hints: ["A window is valid while max − min ≤ limit.", "Keep two monotonic deques for the window max and min.", "Shrink from the left when the difference exceeds the limit."],
    brute: { time: "O(n²)", idea: "Every start, track running max/min." }, optimal: { time: "O(n)", space: "O(n)", idea: "Two monotonic deques." },
    ref: function (nums: number[], limit: number) { const mx: number[] = [], mn: number[] = []; let l = 0, best = 0, hx = 0, hn = 0; for (let r = 0; r < nums.length; r++) { while (mx.length > hx && nums[mx[mx.length - 1]] <= nums[r]) mx.pop(); mx.push(r); while (mn.length > hn && nums[mn[mn.length - 1]] >= nums[r]) mn.pop(); mn.push(r); while (nums[mx[hx]] - nums[mn[hn]] > limit) { l++; if (mx[hx] < l) hx++; if (mn[hn] < l) hn++; } best = Math.max(best, r - l + 1); } return best; },
    gen: (r) => [[[8, 2, 4, 7], 4], [[10, 1, 2, 4, 7, 2], 5], [[4, 2, 2, 2, 4, 4, 2, 2], 0], ...sizes.map((n) => [r.arr(n, 1, 100), r.int(0, 40)])],
  },
  "v-next-greater-circular": {
    hints: ["Walk the array twice (index i mod n) so elements can see values before them.", "Keep a stack of indices still waiting for a greater value.", "Only push indices during the first pass."],
    brute: { time: "O(n²)", idea: "For each element, scan forward circularly." }, optimal: { time: "O(n)", space: "O(n)", idea: "Monotonic stack over two passes." },
    ref: function (nums: number[]) { const n = nums.length, out = new Array(n).fill(-1), st: number[] = []; for (let i = 0; i < 2 * n; i++) { const x = nums[i % n]; while (st.length && nums[st[st.length - 1]] < x) out[st.pop()!] = x; if (i < n) st.push(i); } return out; },
    gen: (r) => [[[1, 2, 1]], [[5, 4, 3, 2, 1]], [[3, 3]], ...sizes.map((n) => [r.arr(n, 1, 50)])],
  },
  "v-sum-subarray-mins": {
    hints: ["Count, for each element, how many subarrays it is the minimum of.", "Distance to the previous smaller and next smaller-or-equal element gives that count.", "Use monotonic stacks; sum value × left × right modulo 1,000,000,007."],
    brute: { time: "O(n²)", idea: "Every subarray with a running min." }, optimal: { time: "O(n)", space: "O(n)", idea: "Contribution technique with monotonic stacks." },
    ref: function (arr: number[]) { const M = 1000000007, n = arr.length, left = new Array(n), right = new Array(n), st: number[] = []; for (let i = 0; i < n; i++) { while (st.length && arr[st[st.length - 1]] > arr[i]) st.pop(); left[i] = st.length ? i - st[st.length - 1] : i + 1; st.push(i); } st.length = 0; for (let i = n - 1; i >= 0; i--) { while (st.length && arr[st[st.length - 1]] >= arr[i]) st.pop(); right[i] = st.length ? st[st.length - 1] - i : n - i; st.push(i); } let s = 0; for (let i = 0; i < n; i++) s = (s + ((arr[i] * left[i]) % M) * right[i]) % M; return s; },
    gen: (r) => [[[3, 1, 2, 4]], [[11, 81, 94, 43, 3]], [[1]], ...sizes.map((n) => [r.arr(n, 1, 30000)])],
  },
  "v-search-rotated-dups": {
    hints: ["Duplicates break the 'which half is sorted' test when nums[lo] = nums[mid] = nums[hi].", "In that case, shrink both ends by one and continue.", "Otherwise binary-search as usual."],
    brute: { time: "O(n)", idea: "Linear scan." }, optimal: { time: "O(log n) average, O(n) worst", space: "O(1)", idea: "Binary search, shrinking ends on ties." },
    ref: function (nums: number[], target: number) { let lo = 0, hi = nums.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (nums[m] === target) return true; if (nums[lo] === nums[m] && nums[m] === nums[hi]) { lo++; hi--; } else if (nums[lo] <= nums[m]) { if (nums[lo] <= target && target < nums[m]) hi = m - 1; else lo = m + 1; } else { if (nums[m] < target && target <= nums[hi]) lo = m + 1; else hi = m - 1; } } return false; },
    gen: (r) => { const mk = (n: number) => { const a = r.arr(n, 0, Math.max(2, n >> 1)).sort((x, y) => x - y); const k = r.int(0, n - 1); return [...a.slice(k), ...a.slice(0, k)]; }; return [[[2, 5, 6, 0, 0, 1, 2], 0], [[2, 5, 6, 0, 0, 1, 2], 3], [[1, 0, 1, 1, 1], 0], ...sizes.flatMap((n) => { const a = mk(n); return [[a, a[r.int(0, n - 1)]], [a, -1]]; })]; },
  },
  "v-rotation-count": {
    hints: ["The rotation count is the index of the minimum.", "Compare the middle with the last element to know which side the minimum is on.", "Binary search until lo = hi."],
    brute: { time: "O(n)", idea: "Find the minimum by scanning." }, optimal: { time: "O(log n)", space: "O(1)", idea: "Binary search against the last element." },
    ref: function (nums: number[]) { let lo = 0, hi = nums.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (nums[m] > nums[hi]) lo = m + 1; else hi = m; } return lo; },
    gen: (r) => [[[15, 18, 2, 3, 6, 12]], [[7, 9, 11, 12, 5]], [[1, 2, 3]], ...sizes.map((n) => { const a = r.distinct(n, -10000, 10000).sort((x, y) => x - y); const k = r.int(0, n - 1); return [[...a.slice(k), ...a.slice(0, k)]]; })],
  },
  "v-ship-within-days": {
    hints: ["For a capacity C, a greedy pass tells you how many days you need.", "Days needed falls as C rises: binary-search C.", "Search between max(weight) and sum(weights)."],
    brute: { time: "O(n · sum)", idea: "Try every capacity." }, optimal: { time: "O(n log sum)", space: "O(1)", idea: "Binary search on the answer." },
    ref: function (weights: number[], days: number) { let lo = Math.max(...weights), hi = weights.reduce((a, b) => a + b, 0); while (lo < hi) { const m = Math.floor((lo + hi) / 2); let d = 1, cur = 0; for (const w of weights) { if (cur + w > m) { d++; cur = 0; } cur += w; } if (d <= days) hi = m; else lo = m + 1; } return lo; },
    gen: (r) => [[[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5], [[3, 2, 2, 4, 1, 4], 3], [[1, 2, 3, 1, 1], 4], ...sizes.map((n) => [r.arr(n, 1, 500), r.int(1, n)])],
  },
  "v-kth-largest-distinct": {
    hints: ["Remove duplicates first.", "Then you need the k-th largest of the distinct values.", "Return −1 when there are fewer than k distinct values."],
    brute: { time: "O(n log n)", idea: "Sort distinct values." }, optimal: { time: "O(n log k)", space: "O(n)", idea: "Set + min-heap of size k (or quickselect)." },
    ref: function (nums: number[], k: number) { const d = [...new Set(nums)].sort((a, b) => b - a); return k <= d.length ? d[k - 1] : -1; },
    gen: (r) => [[[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], [[1, 1, 1], 2], [[7], 1], ...sizes.map((n) => [r.arr(n, -50, 50), r.int(1, 30)])],
  },
  "v-covered-length": {
    hints: ["Overlapping parts must count once.", "Sort by start and merge.", "Sum the merged lengths (end − start)."],
    brute: { time: "O(span)", idea: "Mark each unit of the line." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Sort, merge, sum." },
    ref: function (intervals: number[][]) { const a = intervals.map((x) => [x[0], x[1]]).sort((x, y) => x[0] - y[0]); let tot = 0, s = -Infinity, e = -Infinity; for (const [x, y] of a) { if (x > e) { if (e > s) tot += e - s; s = x; e = y; } else e = Math.max(e, y); } if (e > s) tot += e - s; return tot; },
    gen: (r) => [[[]], [[[1, 3], [2, 6], [8, 10]]], [[[1, 4], [4, 5]]], ...sizes.map((n) => [ivs(r, n, n * 3, 20)])],
  },
  "v-remove-interval": {
    hints: ["Each interval is either untouched, cut on the left, cut on the right, split in two, or removed.", "Keep the part before the removed range and the part after it.", "Drop empty pieces."],
    brute: { time: "O(span)", idea: "Expand to units, remove, rebuild." }, optimal: { time: "O(n)", space: "O(n)", idea: "One pass with interval arithmetic." },
    ref: function (intervals: number[][], toRemove: number[]) { const out: number[][] = []; const [a, b] = toRemove; for (const [s, e] of intervals) { if (e <= a || s >= b) { out.push([s, e]); continue; } if (s < a) out.push([s, a]); if (e > b) out.push([b, e]); } return out; },
    gen: (r) => [[[[0, 2], [3, 4], [5, 7]], [1, 6]], [[[0, 5]], [2, 3]], [[[-5, -4], [-3, -2], [1, 2]], [-1, 0]], ...sizes.map((n) => { const pts = r.distinct(2 * n, 0, n * 10).sort((x, y) => x - y); const iv: number[][] = []; for (let i = 0; i < 2 * n; i += 2) iv.push([pts[i], pts[i + 1]]); const a = r.int(0, n * 10), b = a + r.int(1, n * 3); return [iv, [a, b]]; })],
  },
  "v-max-non-overlapping": {
    hints: ["Greedy by earliest end time.", "Take an interval if it starts at or after the last taken end.", "Sorting by end makes the greedy choice safe."],
    brute: { time: "O(2ⁿ)", idea: "Every subset." }, optimal: { time: "O(n log n)", space: "O(1)", idea: "Sort by end, greedy." },
    ref: function (intervals: number[][]) { const a = intervals.map((x) => [x[0], x[1]]).sort((x, y) => x[1] - y[1]); let n = 0, end = -Infinity; for (const [s, e] of a) if (s >= end) { n++; end = e; } return n; },
    gen: (r) => [[[]], [[[1, 2], [2, 3], [3, 4], [1, 3]]], [[[1, 2], [1, 2], [1, 2]]], ...sizes.map((n) => [ivs(r, n, n * 2, 15)])],
  },
  "v-peak-overlap": {
    hints: ["Turn intervals into +1 (start) and −1 (end) events.", "Process ends before starts at the same time (half-open intervals).", "Track the running count and the earliest time it peaks."],
    brute: { time: "O(n · span)", idea: "Count at every time." }, optimal: { time: "O(n log n)", space: "O(n)", idea: "Sweep line over sorted events." },
    ref: function (intervals: number[][]) { const ev: number[][] = []; for (const [s, e] of intervals) { ev.push([s, 1]); ev.push([e, -1]); } ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let cur = 0, best = 0, at = 0; for (const [t, d] of ev) { cur += d; if (cur > best) { best = cur; at = t; } } return [best, best ? at : 0]; },
    gen: (r) => [[[[0, 30], [5, 10], [15, 20]]], [[[1, 5], [5, 9]]], [[]], ...sizes.map((n) => [ivs(r, n, n * 4, 40)])],
  },
  "v-longest-sum-k": {
    hints: ["Prefix sums: a segment sums to k when prefix[j] − prefix[i] = k.", "Remember the FIRST index where each prefix sum appeared (longest segment).", "Values can be negative, so no sliding window."],
    brute: { time: "O(n²)", idea: "Every segment." }, optimal: { time: "O(n)", space: "O(n)", idea: "Prefix sums + first-occurrence map." },
    ref: function (nums: number[], k: number) { const first = new Map<number, number>([[0, -1]]); let s = 0, best = 0; for (let i = 0; i < nums.length; i++) { s += nums[i]; if (first.has(s - k)) best = Math.max(best, i - first.get(s - k)!); if (!first.has(s)) first.set(s, i); } return best; },
    gen: (r) => [[[1, -1, 5, -2, 3], 3], [[-2, -1, 2, 1], 1], [[1, 2, 3], 7], ...sizes.map((n) => [r.arr(n, -10, 10), r.int(-20, 20)])],
  },
  "v-decoded-length": {
    hints: ["You don't need the decoded string, only its length.", "Use a stack of (multiplier, length-so-far) when you meet '[' and ']'.", "On ']', length = previous + multiplier × inner length."],
    brute: { time: "O(output)", idea: "Decode the string fully and measure it." }, optimal: { time: "O(n)", space: "O(depth)", idea: "Stack of lengths and multipliers." },
    ref: function (s: string) { const st: number[][] = []; let cur = 0, num = 0; for (const ch of s) { if (ch >= "0" && ch <= "9") num = num * 10 + Number(ch); else if (ch === "[") { st.push([cur, num]); cur = 0; num = 0; } else if (ch === "]") { const [prev, k] = st.pop()!; cur = prev + k * cur; } else cur++; } return cur; },
    gen: (r) => { const mk = (d: number): string => { let out = ""; const parts = r.int(1, 3); for (let i = 0; i < parts; i++) out += d > 0 && r.next() < 0.5 ? `${r.int(1, 9)}[${mk(d - 1)}]` : r.str(r.int(1, 4), "abcxyz"); return out; }; return [["3[a]2[bc]"], ["3[a2[c]]"], ["abc"], ...[2, 3, 4, 5].map((d) => [mk(d)])]; },
  },
  "v-count-anagram-windows": {
    hints: ["A window of length |p| is an anagram when its letter counts equal p's.", "Slide a fixed-size window, updating counts in O(1).", "Track how many letters currently match."],
    brute: { time: "O(n · m log m)", idea: "Sort each window." }, optimal: { time: "O(n)", space: "O(26)", idea: "Fixed sliding window with counts." },
    ref: function (s: string, p: string) { if (p.length > s.length) return 0; const need = new Array(26).fill(0), have = new Array(26).fill(0); for (const c of p) need[c.charCodeAt(0) - 97]++; let n = 0; for (let i = 0; i < s.length; i++) { have[s.charCodeAt(i) - 97]++; if (i >= p.length) have[s.charCodeAt(i - p.length) - 97]--; if (i >= p.length - 1 && have.every((v, j) => v === need[j])) n++; } return n; },
    gen: (r) => [["cbaebabacd", "abc"], ["abab", "ab"], ["a", "ab"], ...sizes.map((n) => [r.str(n, "abc"), r.str(r.int(1, 4), "abc")])],
  },
  "v-kth-missing-positive": {
    hints: ["Before index i, arr[i] − (i + 1) positive numbers are missing.", "Binary search the first index where that count reaches k.", "The answer is k + that index."],
    brute: { time: "O(n + k)", idea: "Walk the numbers 1, 2, 3, … counting gaps." }, optimal: { time: "O(log n)", space: "O(1)", idea: "Binary search on missing counts." },
    ref: function (arr: number[], k: number) { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] - (m + 1) < k) lo = m + 1; else hi = m; } return lo + k; },
    gen: (r) => [[[2, 3, 4, 7, 11], 5], [[1, 2, 3, 4], 2], [[5], 1], ...sizes.map((n) => [r.distinct(n, 1, n * 3).sort((a, b) => a - b), r.int(1, n * 2)])],
  },
  "v-find-all-duplicates": {
    hints: ["Values are in 1..n, so a value can point at an index.", "Flip the sign at index |x| − 1; if it's already negative, x is a duplicate.", "Sort the result at the end."],
    brute: { time: "O(n log n)", idea: "Sort and compare neighbours, or count with a map." }, optimal: { time: "O(n)", space: "O(1) extra", idea: "Sign marking (index as a hash)." },
    ref: function (nums: number[]) { const c = new Map<number, number>(); for (const x of nums) c.set(x, (c.get(x) ?? 0) + 1); return [...c.entries()].filter(([, v]) => v === 2).map(([k]) => k).sort((a, b) => a - b); },
    gen: (r) => [[[4, 3, 2, 7, 8, 2, 3, 1]], [[1, 1, 2]], [[1]], ...sizes.map((n) => { const a = Array.from({ length: n }, (_, i) => i + 1); const out: number[] = []; for (const x of r.shuffle(a)) { if (out.length >= n) break; out.push(x); if (r.next() < 0.3 && out.length < n) out.push(x); } return [r.shuffle(out.slice(0, n))]; })],
  },
  "v-sort-k-colors": {
    hints: ["Colours are 1..k, so you can count them.", "Counting sort: count each colour, then write them back in order.", "For an in-place, O(1)-extra version, partition range by range."],
    brute: { time: "O(n log n)", idea: "Any comparison sort." }, optimal: { time: "O(n + k)", space: "O(k)", idea: "Counting sort." },
    ref: function (colors: number[], k: number) { const c = new Array(k + 1).fill(0); for (const x of colors) c[x]++; const out: number[] = []; for (let v = 1; v <= k; v++) for (let i = 0; i < c[v]; i++) out.push(v); return out; },
    gen: (r) => [[[3, 2, 2, 1, 4], 4], [[2, 1, 1, 2, 2], 2], [[1], 1], ...sizes.map((n) => { const k = r.int(1, 20); return [r.arr(n, 1, k), k]; })],
  },
};
