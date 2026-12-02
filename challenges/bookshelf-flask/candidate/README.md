# Bookshelf API — contract

A small library service (Flask, in-memory). **This README is the source of truth** for behaviour.

| Method & path | Success | Errors |
|---|---|---|
| `POST /books` `{title, author, isbn, copies?}` | `201` + book (`id, title, author, isbn, copies, available`) | `400` bad/missing fields or `copies` not an integer in 1..1000 · `409` ISBN already exists (hyphens/spaces/case ignored) |
| `GET /books?q=&sort=title\|author&order=asc\|desc` | `200` list; `q` is a case-insensitive substring of title **or** author; default `sort=title&order=asc`; ties broken by `id` | `400` bad `sort`/`order` |
| `GET /books/<id>` | `200` book | `404` unknown id |
| `PATCH /books/<id>` `{copies}` | `200` updated book, **persisted**; `available` keeps counting copies on loan | `400` invalid · `404` unknown · `409` copies < copies on loan |
| `DELETE /books/<id>` | `204` | `404` unknown |
| `POST /books/<id>/checkout` `{member_id}` | `200` book with `available - 1` | `400` no `member_id` · `404` unknown · `409` none available |

Rules: never return `500` for bad client input. Text fields are trimmed and inner whitespace collapsed. Ids are never reused.

## Run
```
pip install flask pytest
python -m pytest tests -q
```
