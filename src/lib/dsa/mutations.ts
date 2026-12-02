/**
 * Mutation-ready problems for the debugging and write-the-tests rounds, written for Interview OS. Each has a clean,
 * readable JavaScript reference and a set of targeted mutants (one exact text edit each) of the kinds real bugs take:
 * off-by-one, wrong comparator, wrong base case, missing modulo (overflow), wrong update, wrong init.
 * CI proves the clean source passes every hidden test and every mutant alone fails at least one.
 * Server-side only in practice (the round shows buggy code, never the mutant list).
 */
export type MutantKind = "off_by_one" | "comparator" | "base_case" | "overflow" | "update" | "init";
export type Mutant = { id: string; kind: MutantKind; find: string; replace: string; explain: string };
export type MutationProblem = { slug: string; source: string; mutants: Mutant[] };

export const MUTANT_KIND_LABEL: Record<MutantKind, string> = {
  off_by_one: "Off-by-one", comparator: "Wrong comparison", base_case: "Wrong base case", overflow: "Missing modulo / overflow", update: "Wrong update", init: "Wrong initial value",
};

const m = (id: string, kind: MutantKind, find: string, replace: string, explain: string): Mutant => ({ id, kind, find, replace, explain });

export const MUTATION_PROBLEMS: MutationProblem[] = [
  { slug: "oa-busiest-window", source: `function busiestWindow(orders, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += orders[i];
  let best = sum;
  for (let i = k; i < orders.length; i++) {
    sum += orders[i] - orders[i - k];
    best = Math.max(best, sum);
  }
  return best;
}`, mutants: [
    m("b1", "off_by_one", "for (let i = 0; i < k; i++) sum", "for (let i = 0; i < k - 1; i++) sum", "The first window sums only k − 1 values."),
    m("b2", "off_by_one", "orders[i] - orders[i - k]", "orders[i] - orders[i - k + 1]", "The window drops the wrong element when it slides, so it is one short."),
    m("b3", "comparator", "best = Math.max(best, sum)", "best = Math.min(best, sum)", "It tracks the minimum window instead of the maximum."),
    m("b4", "init", "let best = sum;", "let best = 0;", "best ignores the first window and starts at 0."),
    m("b5", "update", "sum += orders[i] - orders[i - k];", "sum += orders[i];", "The window never drops its oldest value, so it keeps growing."),
  ] },
  { slug: "oa-shortest-batch", source: `function shortestBatch(target, parcels) {
  let left = 0, sum = 0, best = Infinity;
  for (let right = 0; right < parcels.length; right++) {
    sum += parcels[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= parcels[left];
      left++;
    }
  }
  return best === Infinity ? 0 : best;
}`, mutants: [
    m("s1", "comparator", "while (sum >= target)", "while (sum > target)", "A window whose total equals the target is not counted."),
    m("s2", "off_by_one", "right - left + 1", "right - left", "The window length is one too small."),
    m("s3", "base_case", "best === Infinity ? 0 : best", "best === Infinity ? -1 : best", "Returns −1 instead of 0 when no batch is heavy enough."),
    m("s4", "update", "sum -= parcels[left];\n      left++;", "left++;\n      sum -= parcels[left];", "It removes the wrong parcel when shrinking the window."),
  ] },
  { slug: "oa-max-tips", source: `function maxTips(tips) {
  let prev2 = 0, prev1 = 0;
  for (const t of tips) {
    const cur = Math.max(prev1, prev2 + t);
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}`, mutants: [
    m("t1", "update", "Math.max(prev1, prev2 + t)", "Math.max(prev1, prev1 + t)", "It adds the tip to the previous house's best, allowing neighbours."),
    m("t2", "update", "prev2 = prev1;\n    prev1 = cur;", "prev1 = cur;\n    prev2 = prev1;", "The two variables are updated in the wrong order."),
    m("t3", "base_case", "return prev1;", "return prev2;", "Returns the answer for one house fewer."),
    m("t4", "comparator", "Math.max(prev1, prev2 + t)", "Math.min(prev1, prev2 + t)", "Takes the smaller option at each house."),
  ] },
  { slug: "oa-coin-ways", source: `function waysToPay(amount, coins) {
  const MOD = 1000000007;
  const ways = new Array(amount + 1).fill(0);
  ways[0] = 1;
  for (const c of coins) {
    for (let a = c; a <= amount; a++) {
      ways[a] = (ways[a] + ways[a - c]) % MOD;
    }
  }
  return ways[amount];
}`, mutants: [
    m("c1", "base_case", "ways[0] = 1;", "ways[0] = 0;", "With no way to pay 0, every count stays 0."),
    m("c2", "off_by_one", "a <= amount", "a < amount", "The amount itself is never filled in."),
    m("c3", "overflow", "(ways[a] + ways[a - c]) % MOD", "ways[a] + ways[a - c]", "Without the modulo the count overflows for large amounts."),
    m("c4", "off_by_one", "for (let a = c; a", "for (let a = c + 1; a", "Paying exactly one coin of each value is skipped."),
  ] },
  { slug: "oa-decode-signals", source: `function decodeWays(s) {
  const MOD = 1000000007;
  if (s.length === 0) return 0;
  let prev = 1;
  let cur = s[0] === "0" ? 0 : 1;
  for (let i = 2; i <= s.length; i++) {
    let next = 0;
    if (s[i - 1] !== "0") next = cur;
    const two = Number(s.slice(i - 2, i));
    if (s[i - 2] !== "0" && two >= 10 && two <= 26) next = (next + prev) % MOD;
    prev = cur;
    cur = next;
  }
  return cur;
}`, mutants: [
    m("d1", "comparator", "two <= 26", "two < 26", "26 (Z) is not accepted as a two-digit letter."),
    m("d2", "base_case", `let cur = s[0] === "0" ? 0 : 1;`, "let cur = 1;", "A leading 0 is treated as decodable."),
    m("d3", "comparator", "two >= 10", "two > 10", "10 (J) is not accepted as a two-digit letter."),
    m("d4", "comparator", `if (s[i - 1] !== "0") next = cur;`, "next = cur;", "A lone 0 is counted as a letter."),
  ] },
  { slug: "oa-next-higher-price", source: `function daysToHigher(prices) {
  const out = new Array(prices.length).fill(0);
  const stack = [];
  for (let i = 0; i < prices.length; i++) {
    while (stack.length && prices[stack[stack.length - 1]] < prices[i]) {
      const j = stack.pop();
      out[j] = i - j;
    }
    stack.push(i);
  }
  return out;
}`, mutants: [
    m("n1", "comparator", "prices[stack[stack.length - 1]] < prices[i]", "prices[stack[stack.length - 1]] <= prices[i]", "An equal price is treated as higher."),
    m("n2", "off_by_one", "out[j] = i - j;", "out[j] = i - j - 1;", "The wait is one day short."),
    m("n3", "update", "const j = stack.pop();", "const j = stack[0]; stack.shift();", "It resolves the oldest waiting day instead of the most recent."),
  ] },
  { slug: "oa-rooftop-water", source: `function storedWater(h) {
  let left = 0, right = h.length - 1, leftMax = 0, rightMax = 0, water = 0;
  while (left < right) {
    if (h[left] < h[right]) {
      leftMax = Math.max(leftMax, h[left]);
      water += leftMax - h[left];
      left++;
    } else {
      rightMax = Math.max(rightMax, h[right]);
      water += rightMax - h[right];
      right--;
    }
  }
  return water;
}`, mutants: [
    m("w1", "comparator", "if (h[left] < h[right])", "if (h[left] > h[right])", "It moves the taller side, so the bound is wrong."),
    m("w2", "update", "rightMax = Math.max(rightMax, h[right]);", "rightMax = h[right];", "rightMax forgets earlier taller walls."),
    m("w3", "off_by_one", "let left = 0, right = h.length - 1,", "let left = 1, right = h.length - 1,", "The first building is skipped."),
    m("w4", "update", "water += leftMax - h[left];", "water += leftMax;", "It adds the wall height instead of the water above the cell."),
  ] },
  { slug: "oa-shelf-banner", source: `function largestBanner(h) {
  const stack = [];
  let best = 0;
  for (let i = 0; i <= h.length; i++) {
    const cur = i === h.length ? 0 : h[i];
    while (stack.length && h[stack[stack.length - 1]] >= cur) {
      const top = stack.pop();
      const left = stack.length ? stack[stack.length - 1] : -1;
      best = Math.max(best, h[top] * (i - left - 1));
    }
    stack.push(i);
  }
  return best;
}`, mutants: [
    m("h1", "off_by_one", "for (let i = 0; i <= h.length; i++)", "for (let i = 0; i < h.length; i++)", "Bars left on the stack at the end are never measured."),
    m("h2", "off_by_one", "(i - left - 1)", "(i - left)", "The width counts one bar too many."),
    m("h3", "base_case", "stack.length ? stack[stack.length - 1] : -1", "stack.length ? stack[stack.length - 1] : 0", "With an empty stack the banner can't reach the first shelf."),
  ] },
  { slug: "oa-version-chain", source: `function longestChain(v) {
  const tails = [];
  for (const x of v) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return tails.length;
}`, mutants: [
    m("v1", "comparator", "if (tails[mid] < x)", "if (tails[mid] <= x)", "Equal builds extend the chain, which must strictly increase."),
    m("v2", "update", "tails[lo] = x;", "tails.push(x);", "Every value is appended, so the length is just n."),
    m("v3", "off_by_one", "let lo = 0, hi = tails.length;", "let lo = 0, hi = tails.length - 1;", "The search can't place a value after the last tail."),
  ] },
  { slug: "oa-courier-speed", source: `function minSpeed(piles, h) {
  let lo = 1, hi = Math.max(...piles);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    let hours = 0;
    for (const p of piles) hours += Math.ceil(p / mid);
    if (hours <= h) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}`, mutants: [
    m("k1", "comparator", "if (hours <= h) hi = mid;", "if (hours < h) hi = mid;", "A speed that finishes exactly on time is rejected."),
    m("k2", "update", "Math.ceil(p / mid)", "Math.floor(p / mid)", "Partial hours are not counted."),
    m("k4", "init", "let lo = 1, hi = Math.max(...piles);", "let lo = 1, hi = Math.min(...piles);", "The upper bound is too small."),
  ] },
  { slug: "oa-profit-segments", source: `function countSegments(profit, k) {
  const seen = new Map([[0, 1]]);
  let sum = 0, count = 0;
  for (const p of profit) {
    sum += p;
    count += seen.get(sum - k) ?? 0;
    seen.set(sum, (seen.get(sum) ?? 0) + 1);
  }
  return count;
}`, mutants: [
    m("p1", "base_case", "new Map([[0, 1]])", "new Map()", "Segments that start at day 0 are never counted."),
    m("p2", "update", "seen.get(sum - k)", "seen.get(k - sum)", "It looks up the wrong prefix sum."),
    m("p3", "update", "count += seen.get(sum - k) ?? 0;\n    seen.set(sum, (seen.get(sum) ?? 0) + 1);", "seen.set(sum, (seen.get(sum) ?? 0) + 1);\n    count += seen.get(sum - k) ?? 0;", "Recording the prefix first counts empty segments when k is 0."),
  ] },
  { slug: "oa-min-start-balance", source: `function minStart(tx) {
  let sum = 0, lowest = 0;
  for (const t of tx) {
    sum += t;
    lowest = Math.min(lowest, sum);
  }
  return Math.max(1, 1 - lowest);
}`, mutants: [
    m("m1", "off_by_one", "Math.max(1, 1 - lowest)", "Math.max(1, -lowest)", "The balance can drop to 0, which the wallet forbids."),
    m("m2", "comparator", "lowest = Math.min(lowest, sum)", "lowest = Math.max(lowest, sum)", "Tracks the highest balance instead of the lowest."),
    m("m3", "update", "sum += t;", "sum = t;", "The balance resets to each transaction instead of accumulating."),
  ] },
  { slug: "oa-even-stacks", source: `function minMoves(heights) {
  const total = heights.reduce((a, b) => a + b, 0);
  if (total % heights.length !== 0) return -1;
  const avg = total / heights.length;
  let moves = 0;
  for (const h of heights) if (h > avg) moves += h - avg;
  return moves;
}`, mutants: [
    m("e1", "base_case", "return -1;", "return 0;", "Impossible cases return 0 instead of −1."),
    m("e2", "update", "if (h > avg) moves += h - avg;", "moves += Math.abs(h - avg);", "Each box is counted twice (removed and added)."),
    m("e3", "comparator", "if (h > avg)", "if (h < avg)", "It counts shortfalls with the wrong sign."),
  ] },
  { slug: "oa-battery-swaps", source: `function minSwaps(gaps, range) {
  let left = range, swaps = 0;
  for (const g of gaps) {
    if (g > range) return -1;
    if (g > left) {
      swaps++;
      left = range;
    }
    left -= g;
  }
  return swaps;
}`, mutants: [
    m("y1", "comparator", "if (g > left)", "if (g >= left)", "It swaps even when the charge is exactly enough."),
    m("y2", "comparator", "if (g > range) return -1;", "if (g >= range) return -1;", "A gap equal to the full range is treated as impossible."),
    m("y3", "init", "let left = range, swaps = 0;", "let left = 0, swaps = 0;", "The scooter starts empty instead of full."),
  ] },
  { slug: "oa-rating-peaks", source: `function countPeaks(ratings) {
  let count = 0;
  for (let i = 1; i + 1 < ratings.length; i++) {
    if (ratings[i] > ratings[i - 1] && ratings[i] > ratings[i + 1]) count++;
  }
  return count;
}`, mutants: [
    m("r1", "comparator", "ratings[i] > ratings[i - 1] && ratings[i] > ratings[i + 1]", "ratings[i] >= ratings[i - 1] && ratings[i] >= ratings[i + 1]", "Flat stretches are counted as peaks."),
    m("r2", "off_by_one", "for (let i = 1; i + 1 < ratings.length; i++)", "for (let i = 1; i + 2 < ratings.length; i++)", "The second-to-last day is never checked."),
    m("r3", "update", "ratings[i] > ratings[i - 1] && ratings[i] > ratings[i + 1]", "ratings[i] > ratings[i - 1] || ratings[i] > ratings[i + 1]", "Beating one neighbour is enough to count."),
  ] },
  { slug: "oa-sku-edit-distance", source: `function editCost(a, b) {
  let prev = [];
  for (let j = 0; j <= b.length; j++) prev.push(j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + same);
    }
    prev = cur;
  }
  return prev[b.length];
}`, mutants: [
    m("x1", "base_case", "const cur = [i];", "const cur = [0];", "Turning a prefix of a into an empty string costs nothing."),
    m("x2", "off_by_one", "a[i - 1] === b[j - 1]", "a[i] === b[j]", "It compares the wrong characters."),
    m("x3", "update", "prev[j - 1] + same", "prev[j - 1] + 1", "Matching characters still cost one edit."),
  ] },
];

export const MUTATION_BY_SLUG: Record<string, MutationProblem> = Object.fromEntries(MUTATION_PROBLEMS.map((p) => [p.slug, p]));

/** Applies mutants (each must match exactly once in the clean source). */
export function applyMutants(source: string, mutants: Mutant[]): string {
  let out = source;
  for (const mu of mutants) {
    const at = out.indexOf(mu.find);
    if (at < 0 || out.indexOf(mu.find, at + 1) >= 0) throw new Error(`Mutant ${mu.id} doesn't match exactly once`);
    out = out.slice(0, at) + mu.replace + out.slice(at + mu.find.length);
  }
  return out;
}

/** Deterministic choice of 2–3 non-overlapping bugs for a debugging round. */
export function pickBugs(p: MutationProblem, seed: number, count = 3): Mutant[] {
  let h = seed >>> 0;
  const rand = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h / 4294967296; };
  const pool = [...p.mutants].sort(() => rand() - 0.5);
  const out: Mutant[] = [];
  for (const mu of pool) {
    if (out.length >= Math.min(count, p.mutants.length)) break;
    // Skip a mutant whose edit overlaps an already chosen one.
    const trial = [...out, mu];
    try { applyMutants(p.source, trial); out.push(mu); } catch { /* overlapping edit */ }
  }
  return out;
}
