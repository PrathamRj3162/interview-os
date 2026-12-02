from flask import Flask

from .store import Store


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["STORE"] = Store()
    from .routes import bp
    app.register_blueprint(bp)
    return app
