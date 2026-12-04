import random, sys, pathlib
from types import SimpleNamespace
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import pytest
from app import create_app


class Clock:
    def __init__(self):
        self.t = 1_000_000.0
    def __call__(self):
        return self.t
    def advance(self, seconds):
        self.t += seconds


@pytest.fixture
def env():
    """A brand-new app, clock and outbox for EVERY test."""
    clock = Clock()
    app = create_app(clock=clock, rng=random.Random(7))
    return SimpleNamespace(app=app, client=app.test_client(), clock=clock, outbox=app.config["OUTBOX"])


def issue(env, email="asha@example.com"):
    """Issue a code the way the service does (bypasses the HTTP request step) and return it."""
    env.app.config["RESET"].issue(email)
    return env.outbox[-1]["code"]


def confirm(env, code, email="asha@example.com", password="brand-new-pass-1"):
    return env.client.post("/auth/reset/confirm", json={"email": email, "code": code, "new_password": password})


def login(env, password, email="asha@example.com"):
    return env.client.post("/auth/login", json={"email": email, "password": password})
