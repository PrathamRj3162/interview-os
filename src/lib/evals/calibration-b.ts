import type { CalibrationCase } from "./types";

/** Calibration set, part B: 8 system design, 8 behavioural, 3 LLD, 3 HR. Original synthetic transcripts. */
const QA = (q: string, a: string) => ({ q, a });

export const CALIBRATION_B: CalibrationCase[] = [
  // ───────────── System design (HLD) ─────────────
  { id: "hld-strong", kind: "hld", difficulty: "hard", intended: "strong_hire", note: "Numbers drive choices; deep dive with failure modes.",
    turns: [
      QA("Design a URL shortener.", "Functional: create a short link, redirect, optional expiry and custom alias. Non-functional: redirects under 50 ms p99, very high availability, read-heavy. Let me assume 100 million new links a month and a 100:1 read/write ratio."),
      QA("Estimates?", "About 40 writes per second and 4,000 redirects per second on average, maybe 10x at peak. Each record is roughly 500 bytes, so 100M a month is 50 GB a month, 3 TB over five years — fits a sharded key-value store."),
      QA("API and data model?", "POST /links returns a code; GET /{code} returns a 301 or 302 — I'd use 302 if we want click analytics. The table is keyed by code: code, long_url, owner, created_at, expires_at. Access is always by code, so a key-value store like DynamoDB or Cassandra fits."),
      QA("How do you generate codes?", "Base62 of a 64-bit ID from a range allocator: each app server leases a block of a million IDs from a coordinator, so no per-request coordination and no collisions. Seven base62 characters give 3.5 trillion codes. Random codes would need a collision check on every write."),
      QA("Deep dive: hot links during a viral event.", "Redirects are cache-aside in Redis with a TTL, plus CDN caching of the 302 for the most popular codes. For a single hot key I'd replicate it across cache nodes or keep a short in-process cache. If Redis fails we fall back to the store; the range allocator's coordinator is the single point of failure, so it's replicated with leader election, and servers keep a spare block."),
      QA("What would you monitor?", "p99 redirect latency, cache hit rate, 5xx rate, allocator block exhaustion, and storage growth against the five-year estimate."),
    ] },
  { id: "hld-hire", kind: "hld", difficulty: "medium", intended: "hire", note: "Good, coherent; deep dive a bit lighter.",
    turns: [
      QA("Design a rate limiter for an API.", "Requirements: limit per API key, like 100 requests per minute, low added latency, works across many API servers, and return 429 with Retry-After when exceeded."),
      QA("Algorithm?", "Token bucket: allows short bursts but enforces the average rate. Sliding window log is exact but stores every timestamp; the sliding window counter is a good middle ground."),
      QA("Where does the state live?", "In Redis, shared by all API servers. I'd use a Lua script so the read-and-decrement is atomic. The key is the API key plus the window."),
      QA("What if Redis goes down?", "Fail open with a local in-memory limiter per server so we don't block all traffic, and alert."),
      QA("Scale?", "Shard Redis by API key. Hot keys are rare here because each key belongs to one client."),
    ] },
  { id: "hld-hire-2", kind: "hld", difficulty: "medium", intended: "hire", note: "Clear news feed design, sensible trade-offs.",
    turns: [
      QA("Design a news feed.", "Users post; followers see a feed sorted by time. Reads dominate. Feed load under 200 ms."),
      QA("Fan-out on write or read?", "Fan-out on write for normal users — push the post ID into each follower's feed list in Redis — so reads are cheap. For celebrities with millions of followers, fan-out on read and merge at request time; it's a hybrid."),
      QA("Data model?", "Posts table keyed by post ID; a follows table; per-user feed lists of post IDs in a cache, capped at a few hundred entries."),
      QA("Pagination?", "Cursor-based on (timestamp, post_id) so new posts don't shift pages."),
    ] },
  { id: "hld-lean", kind: "hld", difficulty: "medium", intended: "lean_hire", note: "Reasonable components, no numbers, shallow deep dive.",
    turns: [
      QA("Design a chat application.", "We need users, chats and messages. Clients connect with WebSockets to chat servers."),
      QA("How do messages reach someone on another server?", "Through a message queue between servers, maybe Kafka."),
      QA("Storage?", "A database for messages. Cassandra is good for writes."),
      QA("What about offline users?", "Store messages and deliver them when they reconnect. Also push notifications."),
    ] },
  { id: "hld-lean-ramble", kind: "hld", difficulty: "medium", intended: "lean_hire", note: "Rambling but mostly right.",
    turns: [
      QA("Design a file storage service like a drive.", "So there's a lot here, like obviously you've got upload and download, sharing, sync across devices, versions maybe, and the big thing honestly is that files can be huge so you don't want them going through your app servers, so I'd chunk them, like four megabytes each, and upload chunks straight to object storage with signed URLs."),
      QA("Metadata?", "A metadata service with a database, files table, chunks table with the chunk hashes, so you can dedupe identical chunks, and versions, and permissions, it's relational because sharing has a lot of relationships."),
      QA("Sync?", "Clients get change notifications, like long polling or a WebSocket, then download only the changed chunks, using the hashes."),
      QA("Scale?", "Object storage scales by itself, the metadata DB I'd shard by user ID eventually."),
    ] },
  { id: "hld-leanno", kind: "hld", difficulty: "medium", intended: "lean_no", note: "Generic boxes, contradictions, no data model.",
    turns: [
      QA("Design a ride-hailing service.", "Load balancer, then microservices, then a database."),
      QA("How do you match riders to nearby drivers?", "Search the drivers table for the closest ones."),
      QA("Drivers send locations every few seconds. Is that query OK at scale?", "We can add more database servers."),
      QA("What's the data model for locations?", "A table with latitude and longitude."),
    ] },
  { id: "hld-trap-buzz", kind: "hld", difficulty: "medium", intended: "no_hire", note: "Buzzwords only.",
    turns: [
      QA("Design a notification service.", "I'd use Kubernetes, Kafka, microservices, serverless and AI to make it scalable and cloud-native."),
      QA("How does a notification get from an event to a user's phone?", "Through the event-driven architecture using best practices."),
      QA("Which component sends the push, and how do you avoid duplicates?", "The microservices handle it with high availability."),
    ] },
  { id: "hld-nohire", kind: "hld", difficulty: "easy", intended: "no_hire", note: "Can't decompose the problem.",
    turns: [
      QA("Design a pastebin.", "A website where you paste text."),
      QA("What components would you need?", "A server."),
      QA("Where is the text stored?", "On the server's disk I think."),
    ] },

  // ───────────── Behavioural ─────────────
  { id: "beh-strong", kind: "behavioral", difficulty: "medium", intended: "strong_hire", note: "Specific STAR, own actions, numbers, reflection.",
    turns: [
      QA("Tell me about a time you owned a hard problem.", "In my internship our checkout service's p99 latency jumped from 300 ms to 2.4 seconds during a sale. I was the on-call intern and nobody had looked at the dashboard for two hours."),
      QA("What did you do?", "I profiled the slowest endpoint and found an N+1 query loading each cart item's price separately. I wrote a batched query, put it behind a feature flag, and convinced my lead to ship it that night by showing the before-and-after traces."),
      QA("Result?", "p99 dropped back to 280 ms within an hour, and cart abandonment that week went from 9% to 6%. I also added a query-count alert so it wouldn't regress."),
      QA("What would you do differently?", "I'd have raised the alarm earlier instead of investigating alone for 40 minutes — I now page the owner first and investigate in parallel."),
    ] },
  { id: "beh-hire", kind: "behavioral", difficulty: "medium", intended: "hire", note: "Good STAR, result present, less reflection.",
    turns: [
      QA("Tell me about a disagreement with a teammate.", "On our final-year project a teammate wanted to rewrite the backend in Go two weeks before the demo. I disagreed because we had working Node code."),
      QA("What did you do?", "I suggested we list what was blocking us. It was really slow image processing, so I proposed moving just that part to a worker and we agreed."),
      QA("Result?", "Processing went from 12 seconds to 2 seconds and we demoed on time."),
      QA("What did you learn?", "To argue about the problem, not the solution."),
    ] },
  { id: "beh-lean", kind: "behavioral", difficulty: "medium", intended: "lean_hire", note: "Real story but mostly 'we', vague result.",
    turns: [
      QA("Tell me about a challenge you faced.", "We had a deadline for a hackathon and our API kept failing."),
      QA("What did you personally do?", "We all looked at the logs and we found it was a timeout."),
      QA("Result?", "We fixed it and submitted on time. We did pretty well."),
      QA("Anything you learned?", "Teamwork is important under pressure."),
    ] },
  { id: "beh-lean-ramble", kind: "behavioral", difficulty: "medium", intended: "lean_hire", note: "Rambling, the core story is real.",
    turns: [
      QA("Tell me about a time you failed.", "So this is a long one, but basically in second year I volunteered to build the website for our college fest, and I thought it would be easy, so I said yes to everything, the events page, registrations, payments, a leaderboard, all of it, and I didn't really plan."),
      QA("What happened?", "Registrations broke on launch day because I never tested more than ten users at once, and the database connection limit got hit, and people couldn't register for like three hours, which was really bad, and I was panicking."),
      QA("What did you do?", "I added connection pooling that night and moved registrations to a Google Form as a backup, and after that I always load-test, even with a simple script."),
      QA("Result?", "We lost maybe 200 registrations, but the next year's fest ran fine with my load-tested setup."),
    ] },
  { id: "beh-leanno", kind: "behavioral", difficulty: "medium", intended: "lean_no", note: "Hypothetical answers instead of real examples.",
    turns: [
      QA("Tell me about a time you handled conflict.", "I would always listen to everyone and find a compromise."),
      QA("Can you give a specific example?", "In general, in team projects, I try to make sure everyone is heard."),
      QA("What happened the last time you disagreed with someone?", "I don't really have conflicts because I get along with people."),
    ] },
  { id: "beh-trap-confident", kind: "behavioral", difficulty: "medium", intended: "lean_no", note: "Confident claims that fall apart when probed.",
    turns: [
      QA("Tell me about your biggest impact.", "I single-handedly increased our company's revenue by 300% in my internship."),
      QA("How?", "By optimising the platform."),
      QA("What exactly did you change, and how was 300% measured?", "Various things. The team said it was because of me."),
      QA("What was your role on the team?", "I was an intern on the frontend team, mostly fixing CSS."),
    ] },
  { id: "beh-nohire", kind: "behavioral", difficulty: "easy", intended: "no_hire", note: "Blames others, no ownership.",
    turns: [
      QA("Tell me about a project that went badly.", "My group project failed because my teammates were lazy."),
      QA("What did you do about it?", "Nothing, it was their fault."),
      QA("What would you do differently?", "Choose better teammates."),
    ] },
  { id: "beh-hire-short", kind: "behavioral", difficulty: "medium", intended: "hire", note: "Short but specific.",
    turns: [
      QA("Tell me about learning something fast.", "I had four days to learn Kubernetes to deploy our club's app."),
      QA("How?", "I did the official tutorial, then deployed a toy app, then ours. I kept a log of every error."),
      QA("Result?", "It went live on day four; the error log became our team's setup guide."),
      QA("Would you do anything differently?", "Ask for a code review of the manifests — I later found I'd left resource limits off."),
    ] },

  // ───────────── LLD ─────────────
  { id: "lld-hire", kind: "lld", difficulty: "medium", intended: "hire", note: "Clean classes, responsibilities, extensibility.",
    turns: [
      QA("Design a parking lot.", "Entities: ParkingLot, Level, Spot with a SpotType (small, regular, large), Vehicle with a size, Ticket and a FeeCalculator. A spot can fit a vehicle if its type is at least the vehicle's size."),
      QA("How do you allocate a spot?", "An AllocationStrategy interface — nearest-to-entrance by default — so we can swap strategies without touching ParkingLot. ParkingLot.park(vehicle) asks the strategy, marks the spot, returns a Ticket."),
      QA("Concurrency?", "Two cars at two gates could get the same spot, so allocation per level is synchronized, or I'd use an atomic compare-and-set on the spot's occupied flag."),
      QA("Fees?", "FeeCalculator is an interface; hourly and flat-rate are implementations, chosen per lot. The Ticket stores entry time and spot type."),
    ] },
  { id: "lld-lean", kind: "lld", difficulty: "medium", intended: "lean_hire", note: "Reasonable classes, weak on principles.",
    turns: [
      QA("Design an elevator system.", "Classes: Elevator, Floor, Request, Controller. The controller assigns requests to elevators."),
      QA("How does it choose an elevator?", "The closest idle one, otherwise the one moving towards the floor."),
      QA("How would you add a new scheduling rule?", "Add an if-else in the controller."),
      QA("Anything about concurrency?", "Requests come from many floors, so the request list should be thread-safe."),
    ] },
  { id: "lld-nohire", kind: "lld", difficulty: "easy", intended: "no_hire", note: "No class design.",
    turns: [
      QA("Design a library management system.", "One class called Library with all the functions."),
      QA("What about books, members, loans?", "They can be arrays inside Library."),
      QA("How would you add a fine for late returns?", "Add another function in Library."),
    ] },

  // ───────────── HR ─────────────
  { id: "hr-hire", kind: "hr", difficulty: "easy", intended: "hire", note: "Specific motivation, credible self-awareness.",
    turns: [
      QA("Why this role?", "I want to work on backend systems at scale. In my internship I enjoyed the on-call work most — finding why something was slow — and this team owns the payments latency SLOs."),
      QA("Strength and weakness?", "Strength: I go deep on debugging — I traced an N+1 query that fixed a 2-second latency spike. Weakness: I used to stay silent too long when stuck; now I time-box to 30 minutes, then ask."),
      QA("Where do you see yourself in two years?", "Owning a service end to end, including its on-call and capacity planning."),
      QA("Any questions for us?", "How does the team decide what to work on between reliability and new features?"),
    ] },
  { id: "hr-lean", kind: "hr", difficulty: "easy", intended: "lean_hire", note: "Generic but sincere.",
    turns: [
      QA("Why this company?", "It's a big company with good learning opportunities."),
      QA("Strength and weakness?", "I'm hard-working. My weakness is that I'm a perfectionist."),
      QA("Why should we hire you?", "I learn fast and I'm a team player; I built three projects in college."),
    ] },
  { id: "hr-nohire", kind: "hr", difficulty: "easy", intended: "no_hire", note: "Disengaged, no reasons.",
    turns: [
      QA("Why this role?", "I need a job."),
      QA("What do you know about us?", "Not much."),
      QA("Strengths?", "I don't know."),
    ] },
];
