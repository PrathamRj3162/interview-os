from .security import hash_password


def normalise(email) -> str:
    return email.strip().lower() if isinstance(email, str) else ""


class Store:
    """In-memory users and reset codes. Users are keyed by normalised email."""

    def __init__(self):
        self.users = {}
        self.resets = {}  # email -> {"code", "generated_at", "attempts", "used"}
        for email, password, salt in (("asha@example.com", "old-password-1", "s1"), ("bilal@example.com", "bilal-pass-22", "s2")):
            self.users[email] = {"email": email, "salt": salt, "password_hash": hash_password(password, salt)}
