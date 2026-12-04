"""The 7 tests the candidate sees."""
from conftest import confirm, issue, login  # noqa


def test_requesting_a_reset_emails_a_code_that_works(env):
    assert env.client.post("/auth/reset/request", json={"email": "asha@example.com"}).status_code == 202
    assert len(env.outbox) == 1 and env.outbox[0]["to"] == "asha@example.com"
    assert confirm(env, env.outbox[0]["code"]).status_code == 200


def test_code_expires_after_30_seconds(env):
    code = issue(env)
    env.clock.advance(31)
    assert confirm(env, code).status_code == 400


def test_new_password_is_saved(env):
    assert confirm(env, issue(env), password="brand-new-pass-1").status_code == 200
    assert login(env, "brand-new-pass-1").status_code == 200


def test_email_case_does_not_matter_when_confirming(env):
    assert confirm(env, issue(env), email="  ASHA@Example.com ").status_code == 200


def test_a_code_works_only_once(env):
    code = issue(env)
    assert confirm(env, code).status_code == 200
    assert confirm(env, code, password="another-pass-2").status_code == 400


def test_five_wrong_codes_lock_the_code(env):
    code = issue(env)
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert confirm(env, wrong).status_code == 400
    assert confirm(env, code).status_code == 429


def test_unknown_email_gets_the_same_answer(env):
    r = env.client.post("/auth/reset/request", json={"email": "nobody@example.com"})
    assert r.status_code == 202 and env.outbox == []
