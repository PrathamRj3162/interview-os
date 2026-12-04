# MovieDB — follows & notifications (contract = source of truth)

Layered Node service, Express-shaped: `routes.js` → `middleware/auth.js` → `controllers/` → `services/` → `repositories/` → in-memory `db.js`.
Every route needs header `X-User-Id` of an existing user (name case-insensitive, value trimmed), else **401**. `/admin/*` also needs role `admin`, else **403** (and nothing is created).

| Route | Success | Errors |
|---|---|---|
| `POST /admin/movies` `{title, starIds[]}` | **201** `{id, title, starIds, status:"announced", createdAt}`. Title trimmed, inner whitespace collapsed, 1..200 chars. `starIds` 1..50 existing star ids, duplicates collapsed. Client can't set id/status/createdAt. Notifies followers (`type:"announced"`). | 400 invalid |
| `POST /admin/movies/:id/launch` | 200, status `launched`; notifies followers (`type:"launched"`) — including people who followed after the announcement | 404 unknown · **409** already launched (no new notifications) |
| `POST /stars/:id/follow` | **201** first time, **200** if already following (no duplicate) | 404 unknown star |
| `DELETE /stars/:id/follow` | **204** (also when not following); other users' follows untouched | 404 unknown star |
| `GET /me/follows` | `{starIds}` | |
| `GET /me/notifications` | own notifications, newest first (ties: higher id first) | |
| `GET /me/notifications/unread-count` | `{count}` — **only the caller's** unread | |
| `POST /me/notifications/:id/read` | 200, that notification only | **404** unknown **or someone else's** (never reveal it) |

**Notification rule:** when a movie is announced or launched, every user who follows **at least one** of its stars gets **exactly one** notification for that event, however many of its stars they follow.
Never 500 for client input. Run: `node run_tests.js`
