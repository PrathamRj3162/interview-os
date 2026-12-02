import re

from flask import Blueprint, current_app, jsonify, request

bp = Blueprint("books", __name__)

MAX_COPIES = 1000


def store():
    return current_app.config["STORE"]


def error(message: str, status: int):
    return jsonify({"error": message}), status


def norm_isbn(raw: str) -> str:
    return re.sub(r"[\s-]", "", raw).upper()


def public(book: dict) -> dict:
    return {k: book[k] for k in ("id", "title", "author", "isbn", "copies", "available")}


def clean_text(value):
    if not isinstance(value, str):
        return None
    value = " ".join(value.split())
    return value or None


@bp.post("/books")
def create_book():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("JSON object body required", 400)
    title, author, isbn = clean_text(data.get("title")), clean_text(data.get("author")), clean_text(data.get("isbn"))
    if not title or not author or not isbn:
        return error("title, author and isbn are required non-empty strings", 400)
    copies = data.get("copies", 1)
    if isinstance(copies, bool) or not isinstance(copies, int) or not 1 <= copies <= MAX_COPIES:
        return error(f"copies must be an integer between 1 and {MAX_COPIES}", 400)
    key = norm_isbn(isbn)
    if any(norm_isbn(b["isbn"]) == key for b in store().books.values()):
        return error("a book with this isbn already exists", 409)
    book = {"id": store().next_id(), "title": title, "author": author, "isbn": isbn, "copies": copies, "available": copies}
    store().books[book["id"]] = book
    return jsonify(public(book)), 201


@bp.get("/books")
def list_books():
    q = (request.args.get("q") or "").strip().casefold()
    sort = request.args.get("sort", "title")
    order = request.args.get("order", "asc")
    if sort not in ("title", "author") or order not in ("asc", "desc"):
        return error("sort must be title|author and order asc|desc", 400)
    items = [b for b in store().books.values() if q in b["title"].casefold() or q in b["author"].casefold()]
    items.sort(key=lambda b: (b[sort].casefold(), b["id"]), reverse=(order == "desc"))
    return jsonify([public(b) for b in items])


@bp.get("/books/<int:book_id>")
def get_book(book_id: int):
    book = store().books.get(book_id)
    if book is None:
        return error("book not found", 404)
    return jsonify(public(book))


@bp.patch("/books/<int:book_id>")
def update_book(book_id: int):
    book = store().books.get(book_id)
    if book is None:
        return error("book not found", 404)
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or "copies" not in data:
        return error("copies is required", 400)
    copies = data["copies"]
    if isinstance(copies, bool) or not isinstance(copies, int) or not 1 <= copies <= MAX_COPIES:
        return error(f"copies must be an integer between 1 and {MAX_COPIES}", 400)
    on_loan = book["copies"] - book["available"]
    if copies < on_loan:
        return error("cannot reduce copies below the number currently on loan", 409)
    book["copies"] = copies
    book["available"] = copies - on_loan
    return jsonify(public(book))


@bp.delete("/books/<int:book_id>")
def delete_book(book_id: int):
    if store().books.pop(book_id, None) is None:
        return error("book not found", 404)
    return "", 204


@bp.post("/books/<int:book_id>/checkout")
def checkout(book_id: int):
    book = store().books.get(book_id)
    if book is None:
        return error("book not found", 404)
    data = request.get_json(silent=True)
    member = clean_text(data.get("member_id")) if isinstance(data, dict) else None
    if not member:
        return error("member_id is required", 400)
    if book["available"] < 1:
        return error("no copies available", 409)
    book["available"] -= 1
    store().loans.append({"book_id": book_id, "member_id": member})
    return jsonify(public(book))
