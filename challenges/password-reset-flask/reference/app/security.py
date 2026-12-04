import hashlib
import hmac


def hash_password(password: str, salt: str) -> str:
    return hashlib.sha256((salt + password).encode("utf-8")).hexdigest()


def verify_password(password: str, salt: str, expected_hash: str) -> bool:
    return hmac.compare_digest(hash_password(password, salt), expected_hash)


def same(a: str, b: str) -> bool:
    """Constant-time comparison for secrets such as reset codes."""
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))
