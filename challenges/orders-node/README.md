# Orders API — contract (source of truth)

Zero-dependency Node service, Express-shaped router. All routes need header `X-User-Id` (case-insensitive name; blank = missing) else **401**.
Money is **integer cents** everywhere. Ids are integers, never reused.

| Route | Success | Errors |
|---|---|---|
| `POST /orders` `{items:[{sku, qty 1..100, priceCents >= 0}] (1..100 items), note?}` | **201** order `{id, userId, items, note, totalCents, status:"pending", createdAt}`. Client cannot set `id/userId/status/totalCents/createdAt`. `note` trimmed, max 500 chars | 400 invalid body |
| `GET /orders?page=1&limit=10` | 200 `{items, page, limit, total}` — own orders only, newest first, ties by id desc | 400 page < 1, limit outside 1..50, non-integers |
| `GET /orders/:id` | 200 own order | **404** unknown **or not yours** (never 403) |
| `POST /orders/:id/cancel` | 200, status `cancelled` — only from `pending` | 404 as above · **409** if not pending |
| `GET /orders/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | 200 `{from,to,orders,totalCents}` — own, non-cancelled, `createdAt` within **both days inclusive, UTC** | 400 missing/invalid/impossible dates or from > to |

Never answer 500 for client input. Run: `node run_tests.js`
