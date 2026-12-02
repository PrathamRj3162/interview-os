# TICKET OR-311 — regressions after the "orders v2" merge
Make the failing tests pass without editing tests. The README is the contract.
- Creating an order answers 200 instead of 201.
- Order totals are sometimes off by a fraction of a paisa.
- QA created an order that was already "shipped".
- Security: a user could open someone else's order by changing the id in the URL.
- The first page of orders is missing in the app.
- Monthly spend summary misses the last day.
(Support also mentioned "something odd with cancellations" — not triaged.)
