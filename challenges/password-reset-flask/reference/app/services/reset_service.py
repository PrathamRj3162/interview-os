import re

from ..security import hash_password, same, verify_password
from ..store import normalise

EXPIRY_SECONDS = 30
MAX_ATTEMPTS = 5
CODE_RE = re.compile(r"[0-9]{6}", re.ASCII)


class ResetError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def password_ok(pw) -> bool:
    return isinstance(pw, str) and len(pw) >= 8 and len(pw.encode("utf-8")) <= 72


class ResetService:
    def __init__(self, store, clock, rng, outbox):
        self.store, self.clock, self.rng, self.outbox = store, clock, rng, outbox

    def issue(self, email: str) -> None:
        """New 6-digit code (leading zeros kept); replaces any earlier code and resets the attempt counter."""
        code = f"{self.rng.randint(0, 999_999):06d}"
        self.store.resets[email] = {"code": code, "generated_at": self.clock(), "attempts": 0, "used": False}
        self.outbox.append({"to": email, "code": code})

    def request(self, raw_email) -> bool:
        email = normalise(raw_email)
        if email not in self.store.users:
            return False
        self.issue(email)
        return True

    def confirm(self, raw_email, raw_code, new_password) -> None:
        email = normalise(raw_email)
        if not isinstance(raw_code, str) or not CODE_RE.fullmatch(raw_code.strip()):
            raise ResetError(400, "code must be 6 digits")
        if not password_ok(new_password):
            raise ResetError(400, "password must be 8+ characters and at most 72 bytes")
        entry = self.store.resets.get(email)
        if entry is None or entry["used"]:
            raise ResetError(400, "invalid or expired code")
        if entry["attempts"] >= MAX_ATTEMPTS:
            raise ResetError(429, "too many attempts; request a new code")
        if self.clock() - entry["generated_at"] > EXPIRY_SECONDS:
            raise ResetError(400, "invalid or expired code")
        if not same(raw_code.strip(), entry["code"]):
            entry["attempts"] += 1
            raise ResetError(400, "invalid or expired code")
        user = self.store.users[email]
        user["password_hash"] = hash_password(new_password, user["salt"])
        entry["used"] = True

    def login(self, raw_email, password) -> bool:
        user = self.store.users.get(normalise(raw_email))
        return bool(user) and isinstance(password, str) and verify_password(password, user["salt"], user["password_hash"])
