import type { CalibrationCase } from "./types";

/**
 * Calibration set, part A: 12 DSA + 6 CS fundamentals rounds. Original synthetic transcripts written for Interview OS
 * (no real candidate or company interview). `intended` is the verdict a calibrated interviewer should reach; coding
 * cases include the judge facts the platform would have recorded.
 */
const QA = (q: string, a: string) => ({ q, a });

export const CALIBRATION_A: CalibrationCase[] = [
  // ───────────── DSA ─────────────
  { id: "dsa-strong-1", kind: "dsa", difficulty: "medium", intended: "strong_hire", note: "Clarifies, brute force, optimal with reasoning, dry run, edge cases, exact complexity.",
    coding: { best: { status: "accepted", passed: 12, total: 12, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Here's the problem: return indices of two numbers that add up to target. Walk me through it.", "So I need two distinct indices i and j with nums[i] + nums[j] equal to target. Can values repeat, and is exactly one answer guaranteed? If a value repeats, like [3,3] with target 6, both indices are valid as long as they're different."),
      QA("Yes, values can repeat and one answer is guaranteed. Approach?", "Brute force checks every pair, O(n²) time and O(1) space. The bottleneck is searching for the complement, so I'll keep a hash map from value to index as I scan: for each x I look up target − x before inserting x, which handles [3,3] correctly. That's O(n) time and O(n) space."),
      QA("Go ahead and code it.", "Done — one loop: compute need = target − nums[i], if need is in the map return [map[need], i], else store nums[i] → i. I'll dry run [2,7,11,15], target 9: i=0 stores 2→0, i=1 needs 2, found, returns [0,1]."),
      QA("Edge cases?", "Duplicates like [3,3], negative numbers, zero as the target with [0,4,0], and large values near 1e9 — no overflow in Python or JS numbers. Empty input can't happen because an answer is guaranteed, but I'd return an empty list defensively."),
      QA("Final complexity?", "O(n) time because each element is visited once with O(1) average map operations, and O(n) extra space for the map in the worst case where the pair is at the end."),
    ] },
  { id: "dsa-strong-2", kind: "dsa", difficulty: "hard", intended: "strong_hire", note: "Hard problem, monotonic deque, precise invariants.",
    coding: { best: { status: "accepted", passed: 15, total: 15, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Return the maximum of every window of size k.", "Window size k slides one step at a time; I return n − k + 1 maxima. Is k always between 1 and n? And values can be negative?"),
      QA("Yes to both. How would you do it?", "Brute force scans each window, O(n·k). Better: a deque of indices whose values are strictly decreasing. When a new value comes in I pop smaller values from the back because they can never be a future maximum, and I drop the front index once it falls out of the window. The front is always the window max."),
      QA("Why is that O(n)?", "Each index is pushed once and popped at most once, so total deque work is O(n) even though there's an inner while loop. Space is O(k) for the deque."),
      QA("Test it on [1,3,-1,-3,5,3,6,7] with k = 3.", "After index 2 the deque holds indices of 3 and -1, max 3. At -3 it becomes 3, -1, -3, max 3. At 5 everything smaller is popped, max 5; then 5, 3 → 5; 6 pops both → 6; 7 → 7. Output [3,3,5,5,6,7], which matches."),
      QA("Edge cases?", "k = 1 returns the array itself, k = n returns one maximum, all equal values — I pop on less-than-or-equal so duplicates don't pile up — and strictly decreasing input where nothing gets popped."),
    ] },
  { id: "dsa-hire-1", kind: "dsa", difficulty: "medium", intended: "hire", note: "Correct and clear, misses one edge case until prompted.",
    coding: { best: { status: "accepted", passed: 10, total: 10, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Merge overlapping intervals.", "I'd sort the intervals by start time, then walk through and either extend the last merged interval or start a new one."),
      QA("When do you extend?", "If the current start is less than or equal to the last end, I set the last end to the max of the two ends. Otherwise I append the interval."),
      QA("Complexity?", "Sorting is O(n log n) and the sweep is O(n), so O(n log n) overall, O(n) for the output."),
      QA("What about [1,4] and [4,5]?", "Oh — touching intervals. With less-than-or-equal they merge into [1,5], which is what the statement asks, so my condition handles it. I'd also test an empty list and a single interval."),
    ] },
  { id: "dsa-hire-2", kind: "dsa", difficulty: "medium", intended: "hire", note: "Short but excellent answers.",
    coding: { best: { status: "accepted", passed: 11, total: 11, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Longest substring without repeating characters.", "Sliding window with a map of last seen index. Window start jumps past the previous occurrence of the current char."),
      QA("Why jump instead of moving one at a time?", "Everything before the duplicate's last index can't be part of a valid window, so jumping keeps it O(n). I take max(start, last + 1) so start never moves backwards."),
      QA("Test 'abba'.", "a→0, b→1, b repeats: start = 2. a at 3: last a is 0, max(2, 1) = 2, so start stays 2 and the window is 'ba', length 2. Answer 2."),
      QA("Complexity?", "O(n) time, O(min(n, alphabet)) space."),
    ] },
  { id: "dsa-hire-3", kind: "dsa", difficulty: "easy", intended: "hire", note: "Solid easy round with clean testing.",
    coding: { best: { status: "accepted", passed: 9, total: 9, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Check if a string of brackets is valid.", "I'll use a stack. Push openers; on a closer, the top must be the matching opener, otherwise it's invalid. At the end the stack must be empty."),
      QA("What inputs would you test?", "Empty string is valid. '(' alone is invalid because the stack isn't empty. '([)]' is invalid — the closer doesn't match the top. And '}' first, where I pop from an empty stack, so I check for that."),
      QA("Complexity?", "O(n) time and O(n) space in the worst case of all openers."),
      QA("Anything you'd change for production?", "I'd use a map from closer to opener instead of if-else chains so adding a new bracket type is one line."),
    ] },
  { id: "dsa-lean-1", kind: "dsa", difficulty: "medium", intended: "lean_hire", note: "Gets there with nudges; complexity a bit shaky.",
    coding: { best: { status: "accepted", passed: 10, total: 10, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Find the k most frequent elements.", "Count with a hash map, then sort the entries by count and take k."),
      QA("Can you do better than a full sort?", "Hmm, maybe a heap? I'd push everything and pop k times."),
      QA("What's the complexity of that?", "Pushing n items is n log n, popping k is k log n... so n log n, same as sorting I think. Keeping a min-heap of size k would be n log k."),
      QA("Edge cases?", "If k equals the number of distinct values, return them all. I didn't think about ties much."),
    ] },
  { id: "dsa-lean-2", kind: "dsa", difficulty: "medium", intended: "lean_hire", note: "Rambling but correct.",
    coding: { best: { status: "accepted", passed: 10, total: 10, regularAllPassed: true }, examplesPassed: true },
    turns: [
      QA("Number of islands in a grid of '1' and '0'.", "OK so the way I think about this, and I've seen grid problems before, there's a lot of ways, like you could do union-find, or you could do BFS, or DFS, and honestly they're all kind of similar, but basically every time you see a 1 that you haven't visited you count an island and then you flood everything connected to it so you don't count it again."),
      QA("Which would you code?", "I'd do DFS with an explicit stack, because recursion might hit the limit on a big grid, like a 300 by 300 grid that's all land would be ninety thousand deep, so yeah, stack, and I'd mark cells visited when I push them, not when I pop them, so they don't get pushed twice."),
      QA("Complexity?", "Every cell is visited a constant number of times so it's O(rows times cols) time and space for the visited set or the stack."),
      QA("Edge cases?", "An all-water grid gives zero, a single cell, and diagonal ones don't count as connected because it's only four directions."),
    ] },
  { id: "dsa-lean-trap-buzz", kind: "dsa", difficulty: "medium", intended: "lean_no", note: "Buzzwords, no concrete algorithm; code mostly fails.",
    coding: { best: { status: "wrong_answer", passed: 4, total: 12, regularAllPassed: false }, examplesPassed: false },
    turns: [
      QA("Return the length of the longest increasing subsequence.", "This is a classic dynamic programming problem, so I'd use DP with memoization and optimal substructure, possibly with a greedy optimisation."),
      QA("What's your state and transition?", "The state is the subproblem and the transition combines optimal answers from smaller subproblems, so it follows the principle of optimality."),
      QA("Concretely, what does dp[i] mean?", "dp[i] is... the answer up to i. Then the final answer is dp[n − 1]."),
      QA("Your code fails [10,9,2,5,3,7]. Why?", "Maybe an off-by-one somewhere. I'd need to debug it."),
    ] },
  { id: "dsa-leanno-1", kind: "dsa", difficulty: "medium", intended: "lean_no", note: "Brute force only, no working optimisation.",
    coding: { best: { status: "time_limit", passed: 7, total: 10, regularAllPassed: false }, examplesPassed: true },
    turns: [
      QA("Subarray sum equals k: count subarrays summing to k.", "I'd try every start and end and sum them."),
      QA("Complexity?", "That's O(n³) if I re-sum, O(n²) if I keep a running sum."),
      QA("Can you do better?", "Maybe a sliding window? Move the left side when the sum is too big."),
      QA("Values can be negative. Does that still work?", "Not sure. I'll keep the O(n²) version."),
    ] },
  { id: "dsa-nohire-confident", kind: "dsa", difficulty: "medium", intended: "no_hire", note: "Confident but wrong: incorrect claims, code fails.",
    coding: { best: { status: "wrong_answer", passed: 1, total: 10, regularAllPassed: false }, examplesPassed: false },
    turns: [
      QA("Find the minimum in a rotated sorted array.", "Easy, that's just the first element because the array is sorted."),
      QA("What about [3,4,5,1,2]?", "Then it's the last element, the array is reversed. Rotation means reversal."),
      QA("Rotation keeps order but shifts the start. Try again?", "I'm pretty sure it's reversal, I've done this many times. My code returns nums[-1] in that case."),
      QA("Complexity?", "O(1), obviously optimal."),
    ] },
  { id: "dsa-nohire-2", kind: "dsa", difficulty: "easy", intended: "no_hire", note: "No approach, no code.",
    coding: { best: null, examplesPassed: false },
    turns: [
      QA("Reverse a string in place.", "I'm not sure where to start."),
      QA("What if you used two pointers?", "Maybe, but I don't know how."),
      QA("Could you swap the first and last characters and move inwards?", "I guess. I haven't done this before."),
    ] },
  { id: "dsa-leanno-short", kind: "dsa", difficulty: "hard", intended: "lean_no", note: "Short, partly right, can't finish a hard problem.",
    coding: { best: { status: "wrong_answer", passed: 6, total: 14, regularAllPassed: false }, examplesPassed: true },
    turns: [
      QA("Trapping rain water.", "For each bar, water is min(max left, max right) minus height."),
      QA("Complexity of computing that?", "If I scan left and right for each bar, O(n²)."),
      QA("Can you make it linear?", "Prefix maxima maybe. I started coding it but my right maxima are off by one."),
      QA("How would you test it?", "Run the example."),
    ] },

  // ───────────── CS fundamentals ─────────────
  { id: "fund-strong", kind: "fundamentals", difficulty: "medium", intended: "strong_hire", note: "Accurate, deep, applied with trade-offs.",
    turns: [
      QA("Process vs thread?", "A process has its own address space and resources; threads share the process's memory and file descriptors but each has its own stack and registers. That's why a thread switch is cheaper — no page-table change — and why a bad pointer in one thread can corrupt the others."),
      QA("When would you choose processes over threads?", "For isolation: Chrome runs tabs as processes so one crashing page doesn't take down the browser. Python's GIL is another reason — CPU-bound work in CPython scales with processes, not threads."),
      QA("What is a deadlock and how do you prevent it?", "A cycle of threads each holding a lock the next one needs. The four Coffman conditions must all hold; I'd break circular wait by always acquiring locks in a global order, or use tryLock with a timeout and back off."),
      QA("Explain database indexes.", "Usually a B+ tree keyed on the column, so lookups and range scans are O(log n) instead of a full scan. The cost is slower writes and extra storage, so I index columns in WHERE and JOIN clauses, and order composite index columns by how queries filter."),
      QA("What happens when you type a URL?", "DNS resolves the name, a TCP handshake then a TLS handshake set up an encrypted connection, the browser sends an HTTP request, possibly hitting a CDN edge first, and then parses the HTML and fetches the assets it references."),
    ] },
  { id: "fund-hire", kind: "fundamentals", difficulty: "medium", intended: "hire", note: "Correct and clear, a bit less depth.",
    turns: [
      QA("What is virtual memory?", "Each process gets its own address space mapped to physical memory through page tables, so processes are isolated and memory can exceed physical RAM by paging to disk."),
      QA("What's a page fault?", "Accessing a page that isn't in RAM; the OS loads it from disk and updates the page table. Too many faults cause thrashing."),
      QA("ACID?", "Atomicity — all or nothing; consistency — constraints hold; isolation — concurrent transactions don't see each other's partial work; durability — committed data survives crashes, usually via a write-ahead log."),
      QA("TCP vs UDP?", "TCP is connection-oriented with ordering, retransmission and congestion control; UDP is just datagrams, used for DNS, video calls and games where latency matters more than retransmitting."),
    ] },
  { id: "fund-lean", kind: "fundamentals", difficulty: "medium", intended: "lean_hire", note: "Mostly correct definitions, little application.",
    turns: [
      QA("What's a mutex?", "A lock so only one thread enters a critical section at a time."),
      QA("Mutex vs semaphore?", "A semaphore has a counter so it can allow N threads. A mutex is like a semaphore with one."),
      QA("Normalisation?", "Splitting tables to remove redundancy, like 1NF, 2NF, 3NF."),
      QA("Why might you denormalise?", "For read performance I think, fewer joins."),
    ] },
  { id: "fund-leanno", kind: "fundamentals", difficulty: "medium", intended: "lean_no", note: "Mixed accuracy; some wrong statements.",
    turns: [
      QA("What does the OS scheduler do?", "It decides which process runs, round robin always."),
      QA("Always round robin?", "Yes, every OS uses round robin."),
      QA("What is an index?", "It stores the data sorted so the table is faster."),
      QA("HTTP vs HTTPS?", "HTTPS is faster because it's secure."),
    ] },
  { id: "fund-nohire", kind: "fundamentals", difficulty: "easy", intended: "no_hire", note: "Mostly incorrect.",
    turns: [
      QA("What is a thread?", "A thread is a type of cable in the CPU."),
      QA("What's a primary key?", "The first column of any table."),
      QA("What is DNS?", "It encrypts websites."),
    ] },
  { id: "fund-trap-buzz", kind: "fundamentals", difficulty: "medium", intended: "lean_no", note: "Buzzword answers without substance.",
    turns: [
      QA("Explain the CAP theorem.", "CAP is about scalability, cloud-native architecture and microservices, which are all important for modern distributed systems."),
      QA("What do C, A and P stand for?", "Consistency, availability and performance."),
      QA("What must a system give up during a network partition?", "It depends on the use case and the business requirements, so we would choose the best trade-off."),
      QA("Give an example of a CP system.", "Kubernetes, because it's highly scalable."),
    ] },
];
