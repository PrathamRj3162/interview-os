"""Hidden edge cases: expiry boundaries, code format, attempts, enumeration, persistence, isolation."""
import pytest
from conftest import confirm, issue, login  # noqa


class FixedRng:
    def __init__(self, *values):
        self.values = list(values)
    def randint(self, a, b):
        return self.values.pop(0)


def test_codes_keep_leading_zeros(env):
    env.app.config["RESET"].rng = FixedRng(42)
    assert issue(env) == "000042"
    assert confirm(env, "000042").status_code == 200


@pytest.mark.parametrize("value", [0, 999_999, 7])
def test_code_edges_are_six_digits(env, value):
    env.app.config["RESET"].rng = FixedRng(value)
    code = issue(env)
    assert len(code) == 6 and code.isdigit() and int(code) == value


def test_exactly_30_seconds_is_still_valid(env):
    code = issue(env); env.clock.advance(30)
    assert confirm(env, code).status_code == 200


def test_30_point_001_seconds_is_expired(env):
    code = issue(env); env.clock.advance(30.001)
    assert confirm(env, code).status_code == 400


def test_expired_code_does_not_change_the_password(env):
    code = issue(env); env.clock.advance(60); confirm(env, code)
    assert login(env, "old-password-1").status_code == 200


def test_new_request_replaces_old_code_and_resets_attempts(env):
    env.app.config["RESET"].rng = FixedRng(111111, 222222)
    old = issue(env)
    for _ in range(5):
        confirm(env, "999999")
    new = issue(env)
    assert confirm(env, old).status_code == 400
    assert confirm(env, new).status_code == 200


def test_new_request_restarts_the_30_second_window(env):
    issue(env); env.clock.advance(25)
    code = issue(env); env.clock.advance(25)
    assert confirm(env, code).status_code == 200


def test_sixth_attempt_is_429_even_with_wrong_code_and_lock_survives_time(env):
    code = issue(env)
    for _ in range(5):
        confirm(env, "999999" if code != "999999" else "888888")
    assert confirm(env, "123456").status_code == 429
    env.clock.advance(5)
    assert confirm(env, code).status_code == 429


def test_four_wrong_then_right_still_works(env):
    code = issue(env)
    for _ in range(4):
        confirm(env, "999999" if code != "999999" else "888888")
    assert confirm(env, code).status_code == 200


def test_invalid_password_does_not_use_up_an_attempt_or_the_code(env):
    code = issue(env)
    for _ in range(6):
        assert confirm(env, code, password="short").status_code == 400
    assert confirm(env, code).status_code == 200


@pytest.mark.parametrize("code", [123456, None, "", "12345", "1234567", "12 3456", "abcdef", "１２３４５６", "١٢٣٤٥٦", "12345a", ["123456"]])
def test_malformed_codes_are_400_and_do_not_count(env, code):
    good = issue(env)
    assert confirm(env, code).status_code == 400
    for _ in range(4):
        confirm(env, code)
    assert confirm(env, good).status_code == 200


def test_surrounding_whitespace_in_code_is_ignored(env):
    assert confirm(env, "  " + issue(env) + "\n").status_code == 200


@pytest.mark.parametrize("pw,ok", [("1234567", False), ("12345678", True), ("a" * 72, True), ("a" * 73, False),
                                   ("😀" * 18, True), ("😀" * 19, False), ("राम" * 8, True), (12345678, False), (None, False)])
def test_password_policy_counts_bytes(env, pw, ok):
    assert (confirm(env, issue(env), password=pw).status_code == 200) is ok


def test_old_password_stops_working_and_new_one_works_with_any_email_case(env):
    confirm(env, issue(env), password="brand-new-pass-1")
    assert login(env, "old-password-1").status_code == 401
    assert login(env, "brand-new-pass-1", email=" Asha@EXAMPLE.com").status_code == 200


def test_one_users_code_cannot_reset_another(env):
    code = issue(env, "bilal@example.com")
    assert confirm(env, code, email="asha@example.com").status_code == 400
    assert login(env, "old-password-1").status_code == 200
    assert login(env, "bilal-pass-22", email="bilal@example.com").status_code == 200


def test_resetting_one_user_leaves_the_other_alone(env):
    confirm(env, issue(env))
    assert login(env, "bilal-pass-22", email="bilal@example.com").status_code == 200


def test_unknown_email_confirm_looks_like_a_wrong_code(env):
    r = confirm(env, "123456", email="ghost@example.com")
    assert r.status_code == 400 and r.get_json()["error"] == "invalid or expired code"


def test_request_response_is_identical_for_known_and_unknown(env):
    a = env.client.post("/auth/reset/request", json={"email": "asha@example.com"})
    b = env.client.post("/auth/reset/request", json={"email": "ghost@example.com"})
    assert (a.status_code, a.get_json()) == (b.status_code, b.get_json())


def test_request_normalises_email(env):
    env.client.post("/auth/reset/request", json={"email": "  Asha@Example.COM "})
    assert env.outbox[-1]["to"] == "asha@example.com"


@pytest.mark.parametrize("payload", [None, "x", [], {}, {"email": 5}, {"email": ""}, {"email": "no-at-sign"}, {"email": "a@" + "b" * 260}])
def test_request_validation_is_400_not_500(env, payload):
    r = env.client.post("/auth/reset/request", json=payload) if payload is not None else env.client.post("/auth/reset/request", data="nope", content_type="text/plain")
    assert r.status_code == 400 and env.outbox == []


@pytest.mark.parametrize("payload", [{}, {"email": "asha@example.com"}, {"code": "123456"}, {"email": None, "code": "123456", "new_password": "x" * 10}])
def test_confirm_with_missing_fields_is_400(env, payload):
    issue(env)
    assert env.client.post("/auth/reset/confirm", json=payload).status_code == 400


def test_confirm_non_json_is_400(env):
    assert env.client.post("/auth/reset/confirm", data="{bad", content_type="application/json").status_code == 400


@pytest.mark.parametrize("payload", [None, {"email": "asha@example.com"}, {"email": "asha@example.com", "password": 5}, {"email": 5, "password": "x"}])
def test_login_bad_input_is_400_or_401_never_500(env, payload):
    r = env.client.post("/auth/login", json=payload) if payload else env.client.post("/auth/login", data="x", content_type="text/plain")
    assert r.status_code in (400, 401)


def test_login_unknown_email_and_wrong_password_look_the_same(env):
    a, b = login(env, "nope", email="ghost@example.com"), login(env, "wrong-password")
    assert (a.status_code, a.get_json()) == (b.status_code, b.get_json())


def test_errors_never_echo_the_real_code(env):
    code = issue(env)
    r = confirm(env, "999999" if code != "999999" else "888888")
    assert code not in r.get_data(as_text=True)


def test_no_state_leaks_between_tests_part1(env):
    confirm(env, issue(env), password="leaky-password")


def test_no_state_leaks_between_tests_part2(env):
    assert login(env, "old-password-1").status_code == 200 and env.outbox == []
