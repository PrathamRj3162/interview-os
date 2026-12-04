import random
import time

from flask import Flask

from .services.reset_service import ResetService
from .store import Store


def create_app(clock=None, rng=None) -> Flask:
    """One app = one in-memory store. `clock` (seconds) and `rng` are injectable so tests are deterministic."""
    app = Flask(__name__)
    store = Store()
    app.config["STORE"] = store
    app.config["OUTBOX"] = []  # "emails" we would have sent: {"to", "code"}
    app.config["RESET"] = ResetService(store, clock or time.time, rng or random.SystemRandom(), app.config["OUTBOX"])
    from .routes import bp
    app.register_blueprint(bp)
    return app
