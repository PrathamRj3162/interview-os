# TICKET SD-4410 — support desk regressions after the "roles" refactor
Make the failing tests pass without editing tests. README is the contract.
- New tickets disappear right after they are created.
- Replies say success but never show up on the ticket.
- Security: customers can see other customers' tickets in their list.
- Agents get "not found" on customer tickets.
- Sending an empty reply crashes the server.
- Closed tickets can still be changed (audit log full of "closed" events).
