# TICKET BK-142 — "Bookshelf misbehaves after the last refactor"

Reported by support. Make the failing tests pass **without changing the tests**.

- Creating a book with a bad `copies` value crashes the request.
- Looking up a book that doesn't exist doesn't tell the caller so.
- Updating the number of copies "works" but doesn't stick.
- The same ISBN can be added twice if it is typed differently.
- Search and sorting give wrong results.
- Checking a book out fails for every book.

Note: the tests listed are the ones we noticed. The README may describe behaviour that is also broken.
