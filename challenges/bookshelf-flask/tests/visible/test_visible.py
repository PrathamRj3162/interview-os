"""The 7 tests the candidate sees (the ticket lists the symptoms; the README is the contract)."""
from conftest import add  # noqa


def test_create_rejects_bad_copies_with_400(client):
    assert add(client, copies="abc").status_code == 400


def test_get_unknown_book_returns_404(client):
    assert client.get("/books/999").status_code == 404


def test_patch_copies_is_persisted(client):
    bid = add(client).get_json()["id"]
    assert client.patch(f"/books/{bid}", json={"copies": 5}).status_code == 200
    assert client.get(f"/books/{bid}").get_json()["copies"] == 5


def test_duplicate_isbn_is_409_even_if_formatted_differently(client):
    assert add(client, isbn="978-0-13-235088-4").status_code == 201
    assert add(client, title="Other", isbn="9780132350884").status_code == 409


def test_search_is_case_insensitive(client):
    add(client, title="banana", author="Zed", isbn="1")
    add(client, title="Apple", author="Zed", isbn="2")
    add(client, title="cherry", author="Zed", isbn="3")
    names = [b["title"] for b in client.get("/books?q=A").get_json()]
    assert sorted(names) == ["Apple", "banana"]  # order is a different ticket line


def test_sort_order_is_respected(client):
    add(client, title="banana", author="Zed", isbn="1")
    add(client, title="Apple", author="Zed", isbn="2")
    add(client, title="cherry", author="Zed", isbn="3")
    asc = [b["title"] for b in client.get("/books?sort=title&order=asc").get_json()]
    desc = [b["title"] for b in client.get("/books?sort=title&order=desc").get_json()]
    assert asc == ["Apple", "banana", "cherry"] and desc == ["cherry", "banana", "Apple"]


def test_checkout_decrements_availability(client):
    bid = add(client, copies=1).get_json()["id"]
    r = client.post(f"/books/{bid}/checkout", json={"member_id": "m1"})
    assert r.status_code == 200 and r.get_json()["available"] == 0
