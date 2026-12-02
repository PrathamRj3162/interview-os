"""Hidden edge cases the candidate does NOT see. Each maps to one reliability habit being graded."""
import pytest
from conftest import add  # noqa


@pytest.mark.parametrize("bad", [0, -1, 1.5, 2.0, True, False, None, [], {}, "3", 10**9])
def test_copies_must_be_a_real_int_in_range(client, bad):
    assert add(client, copies=bad).status_code == 400


@pytest.mark.parametrize("field", ["title", "author", "isbn"])
@pytest.mark.parametrize("bad", ["", "   ", None, 5, [], "\n\t"])
def test_required_text_fields(client, field, bad):
    assert add(client, **{field: bad}).status_code == 400


def test_non_json_and_wrong_shapes_are_400_not_500(client):
    assert client.post("/books", data="not json", content_type="text/plain").status_code == 400
    assert client.post("/books", data="[]", content_type="application/json").status_code == 400
    assert client.post("/books", data="{bad", content_type="application/json").status_code == 400
    assert client.post("/books").status_code == 400


def test_title_whitespace_is_collapsed_and_unicode_kept(client):
    r = add(client, title="  Le   Petit\nPrince  ", author="Saint-Exupéry", isbn="x1")
    assert r.get_json()["title"] == "Le Petit Prince"
    assert [b["author"] for b in client.get("/books?q=SAINT-exup").get_json()] == ["Saint-Exupéry"]


def test_default_copies_is_one(client):
    r = client.post("/books", json={"title": "T", "author": "A", "isbn": "i"})
    assert r.status_code == 201 and r.get_json()["copies"] == 1 == r.get_json()["available"]


def test_delete_then_get_and_delete_again(client):
    bid = add(client).get_json()["id"]
    assert client.delete(f"/books/{bid}").status_code == 204
    assert client.get(f"/books/{bid}").status_code == 404
    assert client.delete(f"/books/{bid}").status_code == 404


def test_ids_are_never_reused_after_delete(client):
    a = add(client, isbn="a").get_json()["id"]
    client.delete(f"/books/{a}")
    b = add(client, isbn="b").get_json()["id"]
    assert b != a


def test_deleted_books_isbn_can_be_reused(client):
    bid = add(client).get_json()["id"]
    client.delete(f"/books/{bid}")
    assert add(client).status_code == 201


def test_checkout_unknown_book_and_missing_member(client):
    assert client.post("/books/42/checkout", json={"member_id": "m"}).status_code == 404
    bid = add(client).get_json()["id"]
    assert client.post(f"/books/{bid}/checkout", json={}).status_code == 400
    assert client.post(f"/books/{bid}/checkout", json={"member_id": "  "}).status_code == 400


def test_checkout_until_empty_then_409(client):
    bid = add(client, copies=2).get_json()["id"]
    for _ in range(2):
        assert client.post(f"/books/{bid}/checkout", json={"member_id": "m"}).status_code == 200
    assert client.post(f"/books/{bid}/checkout", json={"member_id": "m"}).status_code == 409
    assert client.get(f"/books/{bid}").get_json()["available"] == 0


def test_patch_keeps_loans_consistent(client):
    bid = add(client, copies=3).get_json()["id"]
    client.post(f"/books/{bid}/checkout", json={"member_id": "m"})
    client.post(f"/books/{bid}/checkout", json={"member_id": "n"})
    assert client.patch(f"/books/{bid}", json={"copies": 1}).status_code == 409
    r = client.patch(f"/books/{bid}", json={"copies": 5})
    assert (r.get_json()["copies"], r.get_json()["available"]) == (5, 3)


def test_patch_validation_and_unknown(client):
    assert client.patch("/books/9", json={"copies": 2}).status_code == 404
    bid = add(client).get_json()["id"]
    assert client.patch(f"/books/{bid}", json={}).status_code == 400
    assert client.patch(f"/books/{bid}", json={"copies": "x"}).status_code == 400


def test_list_validation_and_ties(client):
    assert client.get("/books?sort=isbn").status_code == 400
    assert client.get("/books?order=sideways").status_code == 400
    add(client, title="Same", isbn="1")
    add(client, title="same", isbn="2")
    ids = [b["id"] for b in client.get("/books?sort=title").get_json()]
    assert ids == sorted(ids)  # stable tie-break by id


def test_get_non_integer_id_is_404(client):
    assert client.get("/books/abc").status_code == 404


def test_no_state_leaks_between_tests_part1(client):
    add(client, isbn="leak")
    assert len(client.get("/books").get_json()) == 1


def test_no_state_leaks_between_tests_part2(client):
    assert client.get("/books").get_json() == []
