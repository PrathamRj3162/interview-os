# Password reset — contract (source of truth)

Flask service: `routes.py` → `services/reset_service.py` → `store.py`. Emails are matched **trimmed and case-insensitively** everywhere.

| Route | Success | Errors |
|---|---|---|
| `POST /auth/login` `{email, password}` | 200 | 401 wrong email **or** password (same response for both) · 400 non-JSON |
| `POST /auth/reset/request` `{email}` | **202** with the **same body whether or not the account exists**. For an existing account a new **6-digit code** (leading zeros kept, e.g. `000042`) is "emailed" (appended to `OUTBOX`); it **replaces** any earlier code and resets the attempt counter. | 400 email not a string, missing `@`, or > 254 chars |
| `POST /auth/reset/confirm` `{email, code, new_password}` | 200; the new password is **saved** (old one stops working) and the code is **used up** | see rules |

Confirm rules, checked in this order:
1. `code` must be a string of exactly 6 ASCII digits (surrounding whitespace ignored) → else **400**, and it does **not** count as an attempt.
2. `new_password`: 8+ characters and at most **72 bytes** UTF-8 → else **400**, code not used, no attempt counted.
3. No code for that email, or already used → **400** `invalid or expired code` (same message as a wrong code; never reveal which).
4. 5 wrong attempts already → **429** until a new code is requested.
5. Valid for **30 seconds** after it was issued (exactly 30 s is still valid).
6. Wrong code → **400**, counts as an attempt. Codes are compared in constant time and never echoed.

Never 500 for client input. Run: `python run_tests.py`
