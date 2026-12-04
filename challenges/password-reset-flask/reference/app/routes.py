from flask import Blueprint, current_app, jsonify, request

from .services.reset_service import ResetError

bp = Blueprint("auth", __name__)
SENT = "If that account exists, we sent a 6-digit code."


def service():
    return current_app.config["RESET"]


def error(message: str, status: int):
    return jsonify({"error": message}), status


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


@bp.post("/auth/login")
def login():
    data = body()
    if data is None:
        return error("JSON object body required", 400)
    if not service().login(data.get("email"), data.get("password")):
        return error("incorrect email or password", 401)
    return jsonify({"ok": True})


@bp.post("/auth/reset/request")
def reset_request():
    data = body()
    email = data.get("email") if data else None
    if not isinstance(email, str) or "@" not in email or len(email) > 254:
        return error("a valid email is required", 400)
    service().request(email)
    return jsonify({"message": SENT}), 202


@bp.post("/auth/reset/confirm")
def reset_confirm():
    data = body()
    if data is None:
        return error("JSON object body required", 400)
    try:
        service().confirm(data.get("email"), data.get("code"), data.get("new_password"))
    except ResetError as e:
        return error(str(e), e.status)
    return jsonify({"ok": True})
