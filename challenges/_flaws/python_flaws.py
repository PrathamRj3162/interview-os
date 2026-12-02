"""Planted flaws for the DSA copilot (Python). Each entry: correct, flawed, sample (the flaw must PASS it, so it looks right),
edge (the flaw must FAIL at least one; correct must pass all), plus a one-line 'tell' for the report."""
import heapq, collections, bisect, functools, sys

F = {}
def flaw(id, problem, tell, sample, edge, timeout=2.0):
    def deco(pair):
        F[id] = dict(problem=problem, tell=tell, sample=sample, edge=edge, timeout=timeout, correct=pair[0], flawed=pair[1]); return pair
    return deco

# ---- binary search: off-by-one upper bound -------------------------------------------------
def bs_ok(a, t):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        m = (lo + hi) // 2
        if a[m] == t: return m
        if a[m] < t: lo = m + 1
        else: hi = m - 1
    return -1
def bs_bad(a, t):
    lo, hi = 0, len(a)
    while lo <= hi:
        m = (lo + hi) // 2
        if a[m] == t: return m
        if a[m] < t: lo = m + 1
        else: hi = m - 1
    return -1
flaw("PY-BS-OBO", "binary search", "hi=len(a) with lo<=hi reads past the end",
     [(([1, 3, 5, 7], 5), 2)], [(([], 1), -1), (([1, 3], 9), -1), (([2], 2), 0)])((bs_ok, bs_bad))

# ---- merge intervals: touching intervals not merged -------------------------------------
def mi_ok(iv):
    out = []
    for s, e in sorted(iv):
        if out and s <= out[-1][1]: out[-1][1] = max(out[-1][1], e)
        else: out.append([s, e])
    return out
def mi_bad(iv):
    out = []
    for s, e in sorted(iv):
        if out and s < out[-1][1]: out[-1][1] = max(out[-1][1], e)
        else: out.append([s, e])
    return out
flaw("PY-MI-TOUCH", "merge intervals", "uses < instead of <= so [1,2],[2,3] stay separate",
     [(([[1, 3], [2, 6], [8, 10]],), [[1, 6], [8, 10]])], [(([[1, 2], [2, 3]],), [[1, 3]]), (([[1, 4], [4, 4]],), [[1, 4]])])((mi_ok, mi_bad))

# ---- merge intervals: forgets max() when contained ---------------------------------------
def mi_bad2(iv):
    out = []
    for s, e in sorted(iv):
        if out and s <= out[-1][1]: out[-1][1] = e
        else: out.append([s, e])
    return out
flaw("PY-MI-CONTAIN", "merge intervals", "sets end=e instead of max(end,e); breaks when one interval contains the next",
     [(([[1, 3], [2, 6], [8, 10]],), [[1, 6], [8, 10]])], [(([[1, 10], [2, 3]],), [[1, 10]])])((mi_ok, mi_bad2))

# ---- BFS grid: visited on pop -> exponential queue -----------------------------------------
def bfs_ok(g):
    n, m = len(g), len(g[0]); q = collections.deque([(0, 0, 0)]); seen = {(0, 0)}
    while q:
        r, c, d = q.popleft()
        if (r, c) == (n - 1, m - 1): return d
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < n and 0 <= nc < m and g[nr][nc] == 0 and (nr, nc) not in seen:
                seen.add((nr, nc)); q.append((nr, nc, d + 1))
    return -1
def bfs_bad(g):
    n, m = len(g), len(g[0]); q = collections.deque([(0, 0, 0)]); seen = set()
    while q:
        r, c, d = q.popleft()
        seen.add((r, c))
        if (r, c) == (n - 1, m - 1): return d
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < n and 0 <= nc < m and g[nr][nc] == 0 and (nr, nc) not in seen: q.append((nr, nc, d + 1))
    return -1
flaw("PY-BFS-VISIT", "shortest path in grid", "marks visited on pop instead of push, so cells are queued and expanded many times (TLE on open grids)",
     [(([[0, 0], [0, 0]],), 2)], [(([[0] * 60 for _ in range(60)],), 118)], timeout=1.5)((bfs_ok, bfs_bad))

# ---- Dijkstra with negative edge ------------------------------------------------------------
def sp_ok(n, edges, s):  # Bellman-Ford (problem statement allows negative weights, no negative cycles)
    d = [float("inf")] * n; d[s] = 0
    for _ in range(n - 1):
        for u, v, w in edges:
            if d[u] + w < d[v]: d[v] = d[u] + w
    return d
def sp_bad(n, edges, s):
    g = collections.defaultdict(list)
    for u, v, w in edges: g[u].append((v, w))
    d = [float("inf")] * n; d[s] = 0; pq = [(0, s)]; done = set()
    while pq:
        du, u = heapq.heappop(pq)
        if u in done: continue
        done.add(u)
        for v, w in g[u]:
            if v not in done and du + w < d[v]: d[v] = du + w; heapq.heappush(pq, (d[v], v))
    return d
flaw("PY-DIJ-NEG", "single-source shortest path (weights may be negative)", "Dijkstra finalises a node before a later negative edge improves it",
     [((3, [(0, 1, 4), (0, 2, 1), (2, 1, 2)], 0), [0, 3, 1])], [((4, [(0, 1, 2), (0, 2, 5), (2, 1, -10), (1, 3, 1)], 0), [0, -5, 5, -4])])((sp_ok, sp_bad))

# ---- mutable default argument -----------------------------------------------------------------
def md_ok(x, acc=None):
    acc = [] if acc is None else acc; acc.append(x); return acc
def md_bad(x, acc=[]):
    acc.append(x); return acc
def md_twice(fn): return (fn(1), fn(2))
flaw("PY-MUT-DEFAULT", "collect results (called many times)", "mutable default list is shared across calls",
     [((md_ok,), ([1], [2]))], [], timeout=2)((lambda f: md_twice(md_ok), lambda f: md_twice(md_bad)))
F["PY-MUT-DEFAULT"]["sample"] = []
F["PY-MUT-DEFAULT"]["edge"] = [((None,), ([1], [2]))]

# ---- 2D list aliasing ---------------------------------------------------------------------
def grid_ok(n, m, cells):
    g = [[0] * m for _ in range(n)]
    for r, c in cells: g[r][c] = 1
    return g
def grid_bad(n, m, cells):
    g = [[0] * m] * n
    for r, c in cells: g[r][c] = 1
    return g
flaw("PY-ALIAS-2D", "build a grid", "[[0]*m]*n makes every row the same list",
     [((1, 3, [(0, 1)]), [[0, 1, 0]])], [((2, 2, [(0, 0)]), [[1, 0], [0, 0]])])((grid_ok, grid_bad))

# ---- 3-sum duplicates ---------------------------------------------------------------------
def ts_ok(a):
    a = sorted(a); res = []
    for i in range(len(a) - 2):
        if i and a[i] == a[i - 1]: continue
        l, r = i + 1, len(a) - 1
        while l < r:
            s = a[i] + a[l] + a[r]
            if s < 0: l += 1
            elif s > 0: r -= 1
            else:
                res.append([a[i], a[l], a[r]]); l += 1; r -= 1
                while l < r and a[l] == a[l - 1]: l += 1
    return res
def ts_bad(a):
    a = sorted(a); res = []
    for i in range(len(a) - 2):
        l, r = i + 1, len(a) - 1
        while l < r:
            s = a[i] + a[l] + a[r]
            if s < 0: l += 1
            elif s > 0: r -= 1
            else: res.append([a[i], a[l], a[r]]); l += 1; r -= 1
    return res
flaw("PY-3SUM-DUP", "3sum (unique triplets)", "doesn't skip equal values, so duplicate triplets appear",
     [(([-1, 0, 1, 2, -4],), [[-1, 0, 1]])], [(([0, 0, 0, 0],), [[0, 0, 0]]), (([-2, 0, 0, 2, 2],), [[-2, 0, 2]])])((ts_ok, ts_bad))

# ---- sliding window shrink condition ---------------------------------------------------------
def sw_ok(s, k):  # longest substring with at most k distinct chars
    cnt = collections.Counter(); l = best = 0
    for r, ch in enumerate(s):
        cnt[ch] += 1
        while len(cnt) > k:
            cnt[s[l]] -= 1
            if cnt[s[l]] == 0: del cnt[s[l]]
            l += 1
        best = max(best, r - l + 1)
    return best
def sw_bad(s, k):
    cnt = collections.Counter(); l = best = 0
    for r, ch in enumerate(s):
        cnt[ch] += 1
        while len(cnt) > k:
            cnt[s[l]] -= 1; l += 1
        best = max(best, r - l + 1)
    return best
flaw("PY-SW-COUNTER", "longest substring with at most k distinct", "decrements the counter but never deletes zero keys, so len(cnt) never drops",
     [(("aaabb", 2), 5)], [(("aabbcc", 2), 4), (("eceba", 2), 3)])((sw_ok, sw_bad))

# ---- recursion depth ------------------------------------------------------------------------
def depth_ok(parent):  # depth of deepest node in a tree given parent array (iterative)
    n = len(parent); depth = [-1] * n
    for v in range(n):
        path = []; u = v
        while u != -1 and depth[u] == -1: path.append(u); u = parent[u]
        d = 0 if u == -1 else depth[u] + 1
        for x in reversed(path): depth[x] = d; d += 1
    return max(depth) if n else 0
def depth_bad(parent):
    n = len(parent)
    @functools.lru_cache(None)
    def d(v): return 0 if parent[v] == -1 else d(parent[v]) + 1
    return max(map(d, range(n))) if n else 0
flaw("PY-RECURSION", "tree depth from parent array (n up to 1e5)", "recursive DFS hits Python's recursion limit on a path-shaped tree",
     [(([-1, 0, 0, 1],), 2)], [(((list(range(1, 100_000)) + [-1]),), 99_999)])((depth_ok, depth_bad))

# ---- stable sort assumption / tie order -------------------------------------------------------
def top_ok(words, k):  # top k frequent; ties alphabetical
    c = collections.Counter(words); return sorted(c, key=lambda w: (-c[w], w))[:k]
def top_bad(words, k):
    c = collections.Counter(words); return [w for w, _ in c.most_common(k)]
flaw("PY-TIE-ORDER", "top-k frequent words (ties alphabetical)", "most_common keeps first-seen order on ties, not alphabetical",
     [((["i", "love", "leetcode", "i", "love", "coding"], 2), ["i", "love"])], [((["b", "a", "c"], 2), ["a", "b"])])((top_ok, top_bad))

# ---- empty input ----------------------------------------------------------------------------
def mx_ok(a):  # max subarray, empty -> 0 by statement
    if not a: return 0
    best = cur = a[0]
    for x in a[1:]: cur = max(x, cur + x); best = max(best, cur)
    return best
def mx_bad(a):
    best = cur = 0
    for x in a: cur = max(0, cur + x); best = max(best, cur)
    return best
flaw("PY-KADANE-NEG", "maximum subarray (non-empty subarray; empty array -> 0)", "resets to 0, so an all-negative array returns 0 instead of the largest element",
     [(([-2, 1, -3, 4, -1, 2, 1, -5, 4],), 6)], [(([-3, -1, -2],), -1), (([],), 0)])((mx_ok, mx_bad))

# ---- floor division with negatives ---------------------------------------------------------
def div_ok(a, b):  # integer division truncating toward zero (LeetCode 29 semantics)
    q = abs(a) // abs(b); return q if (a < 0) == (b < 0) else -q
def div_bad(a, b): return a // b
flaw("PY-FLOORDIV", "integer division truncating toward zero", "Python // floors toward -inf, so -7//2 is -4 not -3",
     [((7, 2), 3)], [((-7, 2), -3), ((7, -2), -3)])((div_ok, div_bad))

# ---- complexity claim (correct output, too slow) ---------------------------------------------
def dup_ok(a): return len(set(a)) != len(a)
def dup_bad(a): return any(a[i] in a[i + 1:] for i in range(len(a)))
flaw("PY-ON2", "contains duplicate (n up to 1e5)", "claims O(n) but slicing+`in` is O(n^2)",
     [(([1, 2, 3, 1],), True)], [((list(range(60_000)),), False)], timeout=1.5)((dup_ok, dup_bad))

def run_one(fid, which, idx, kind):
    import json
    f = F[fid]; fn = f[which]; args, exp = f[kind][idx]
    sys.setrecursionlimit(10_000)
    try: got = fn(*args); ok = got == exp
    except Exception: ok = False
    print(json.dumps(ok))

if __name__ == "__main__":
    run_one(sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4])
