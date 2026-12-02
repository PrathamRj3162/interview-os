"""In-memory storage. One Store per app instance (tests build a fresh app each time)."""
import itertools


class Store:
    def __init__(self):
        self.books = {}
        self._ids = itertools.count(1)
        self.loans = []

    def next_id(self) -> int:
        return next(self._ids)
