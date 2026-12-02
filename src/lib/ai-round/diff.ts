/** Small line diff (LCS) for the "changes vs original" view. Pure; capped for big files. */
export type DiffLine = { kind: "same" | "add" | "del"; text: string; a?: number; b?: number };

export function lineDiff(before: string, after: string, max = 3000): DiffLine[] {
  const a = before.split("\n"), b = after.split("\n");
  if (a.length > max || b.length > max) return [{ kind: "del", text: `(file too large to diff: ${a.length} → ${b.length} lines)` }];
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push({ kind: "same", text: a[i], a: i + 1, b: j + 1 }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ kind: "del", text: a[i], a: i + 1 }); i++; }
    else { out.push({ kind: "add", text: b[j], b: j + 1 }); j++; }
  }
  while (i < n) { out.push({ kind: "del", text: a[i], a: i + 1 }); i++; }
  while (j < m) { out.push({ kind: "add", text: b[j], b: j + 1 }); j++; }
  return out;
}

/** Only the changed hunks with `context` lines around them. */
export function hunks(lines: DiffLine[], context = 2): (DiffLine | { kind: "gap" })[] {
  const keep = new Set<number>();
  lines.forEach((l, i) => { if (l.kind !== "same") for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep.add(k); });
  const out: (DiffLine | { kind: "gap" })[] = [];
  let last = -1;
  [...keep].sort((x, y) => x - y).forEach((i) => { if (last >= 0 && i > last + 1) out.push({ kind: "gap" }); out.push(lines[i]); last = i; });
  return out;
}
