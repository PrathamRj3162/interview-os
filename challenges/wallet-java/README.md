# Wallet service — contract (source of truth)
Spring-style layering in plain Java 17: `WalletController` (parse/validate → status codes) → `WalletService` (business rules) → `AccountRepository` (storage).

- `createAccount({owner, initial?})` → **201** `{id, owner, balance:"0.00"}`. owner 1..100 chars (trimmed). `initial` decimal **string**, ≥ 0, ≤ 2 decimals, ≤ 1,000,000.00.
- `getAccount(id)` → 200 · **404** unknown · 400 non-positive/non-numeric id.
- `transfer({from, to, amount, idempotencyKey?})` → 200 `{transferId, from, to}`
  - `amount`: decimal **string**, **> 0**, **at most 2 decimal places**, ≤ 1,000,000.00 (`"10"`, `"10.5"`, `" 2.25 "` ok; numbers/doubles rejected).
  - from == to → **400** (whatever the id type). Unknown from/to → **404**. Balance < amount → **409**; balance == amount is allowed.
  - **All-or-nothing**: on any error no balance changes.
  - Same `idempotencyKey` + same request → returns the first result, money moves once. Same key + different request → **422**. A request that failed is not remembered.
  - Thread-safe: concurrent transfers never create or destroy money.
- Never 500 for client input. Balances are returned as strings with exactly 2 decimals.
Run: `sh run.sh`
