"""Derives the candidate-facing BUGGY app from the reference app by applying named bug injections.
Each bug is one (old -> new) text swap, so the verifier can toggle bugs individually (mutation check)."""
import pathlib, shutil, sys

ROOT = pathlib.Path(__file__).parent
FIXED = ROOT / "reference" / "app"

BUGS = {
    # id: (file, old, new, symptom the ticket reports)
    "validation-500": ("routes.py",
        'if isinstance(copies, bool) or not isinstance(copies, int) or not 1 <= copies <= MAX_COPIES:\n        return error(f"copies must be an integer between 1 and {MAX_COPIES}", 400)\n    key = norm_isbn',
        'copies = int(copies)\n    key = norm_isbn',
        "POST /books with copies=\"abc\" crashes with a 500"),
    "no-404": ("routes.py",
        '    book = store().books.get(book_id)\n    if book is None:\n        return error("book not found", 404)\n    return jsonify(public(book))',
        '    book = store().books.get(book_id) or {"id": book_id, "title": "", "author": "", "isbn": "", "copies": 0, "available": 0}\n    return jsonify(public(book))',
        "GET /books/<unknown id> returns 200 with an empty book"),
    "not-saved": ("routes.py",
        '    book["copies"] = copies\n    book["available"] = copies - on_loan\n    return jsonify(public(book))',
        '    book = dict(book)\n    book["copies"] = copies\n    book["available"] = copies - on_loan\n    return jsonify(public(book))',
        "PATCH returns the new copies, but a later GET shows the old value"),
    "isbn-normalise": ("routes.py",
        'if any(norm_isbn(b["isbn"]) == key for b in store().books.values()):',
        'if any(b["isbn"] == isbn for b in store().books.values()):',
        "the same ISBN typed with hyphens is accepted twice"),
    "search-sort": ("routes.py",
        '    q = (request.args.get("q") or "").strip().casefold()',
        '    q = (request.args.get("q") or "").strip()',
        "search for \"a\" misses \"Apple\"; sorting is wrong"),
    "sort-direction": ("routes.py",
        'reverse=(order == "desc"))',
        'reverse=(order == "asc"))',
        "(part of the same ticket line) asc/desc are swapped"),
    "wrong-route": ("routes.py",
        '@bp.post("/books/<int:book_id>/checkout")',
        '@bp.post("/book/<int:book_id>/checkout")',
        "POST /books/<id>/checkout returns 404"),
}

def build(out: pathlib.Path, only=None, skip=()):
    """Copy the reference app to `out`, injecting bugs. only=None -> all bugs."""
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(FIXED, out, ignore=shutil.ignore_patterns("__pycache__"))
    for bid, (fname, old, new, _) in BUGS.items():
        if (only is not None and bid not in only) or bid in skip:
            continue
        f = out / fname
        text = f.read_text()
        assert old in text, f"bug {bid}: anchor not found"
        f.write_text(text.replace(old, new, 1))

if __name__ == "__main__":
    build(pathlib.Path(sys.argv[1]))
