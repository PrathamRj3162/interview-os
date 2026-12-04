# Support desk — contract (source of truth)
Plain Java 17 shaped like Spring Boot: `TicketController` (auth + validation → status codes) → `TicketService` (rules) → `TicketRepository` (storage). Users and roles come from `UserDirectory` (`CUSTOMER`, `AGENT`, `ADMIN`).

Every call takes the caller's user id first; unknown/blank → **401**. Ids that are not positive integers → **404**.

| Call | Success | Errors |
|---|---|---|
| `createTicket(user, {subject})` | **201** `{id, ownerId, subject, status:"OPEN", assigneeId:null, replies:[]}`; subject trimmed, 1..120 chars. Client can't set id/owner/status. Any role may create. | 400 |
| `getTicket(user, id)` | 200 | **404** unknown **or not visible** (identical response) |
| `listTickets(user, status?)` | 200, ordered by id. **Customers see only their own**; agents and admins see all. `status` filter is case-insensitive and trimmed. | 400 unknown status |
| `reply(user, id, {message})` | **201** `{authorId, message}` (trimmed, 1..2000 chars), stored on the ticket. Owner, agents and admins may reply. | 400 missing/blank/non-string/too long · 404 not visible · **409** ticket CLOSED |
| `changeStatus(user, id, {status})` | 200. Staff: OPEN→IN_PROGRESS, IN_PROGRESS→RESOLVED/OPEN, RESOLVED→OPEN, any→CLOSED. **Customers may only CLOSE their own tickets** (else 403). **CLOSED is final for everyone.** | 400 unknown status · 403 · 404 · 409 illegal move / closed |
| `assign(user, id, {agentId})` | 200 — **admins only**; assignee must be an AGENT | 403 · 400 not an agent · 404 · 409 closed |

Thread-safe; never 500 for client input; error bodies never contain exception names. Run: `sh run.sh`
