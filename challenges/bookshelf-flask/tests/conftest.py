import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import pytest
from app import create_app


@pytest.fixture
def client():
    """A brand-new app (and empty store) for EVERY test. Never share state between tests."""
    return create_app().test_client()


def add(client, **kw):
    body = {"title": "Clean Code", "author": "Robert Martin", "isbn": "978-0-13-235088-4", "copies": 2}
    body.update(kw)
    return client.post("/books", json=body)
