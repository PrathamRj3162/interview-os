# Spike: running Flask repo challenges for free (Phase G, step 0)

Measured 2026-12-02 with the `bookshelf-flask` pack (7 visible + 43 hidden tests, 7 planted bugs).

## Results

| Where | How | Result on the buggy candidate app | Time |
|---|---|---|---|
| Native (macOS, Python 3.9, Flask 3.1.3, pytest 8.3.5) | `verify_matrix.py` | ALL GOOD (reference 50/50; each bug caught by exactly one visible test) | < 1 s per run |
| Browser: Pyodide 0.28.3 (Node, same build the app uses) | `pytest.main` in Pyodide; Flask installed with micropip | 26 passed, 24 failed, same 7 visible failures as native | load 7.8 s (first time, then cached) · Flask install 0.7 s · suite 0.8 s |
| Server: Judge0 CE multi-file (language 89, conda Python 3.12.5) | zip with app + tests + vendored pure-Python libs | 26 passed, 24 failed, same as native | 1.6 s CPU, 1.06 MB zip |

## What Pyodide 0.28.3 includes

pytest 8.3.5, pluggy, iniconfig, packaging, Jinja2, MarkupSafe, Click and micropip are in the distribution. Flask, Werkzeug, itsdangerous and Blinker are not. They are pure Python, so we ship their wheels from our own origin (`/py/`), and the CSP needs no PyPI hosts.

## What Judge0 needs

The image has no Flask or pytest, so the zip vendors pure-Python sources for Flask, Werkzeug, Jinja2, MarkupSafe, itsdangerous, Click, Blinker, pytest 8.3.5 (plus the `py.py` shim), pluggy, iniconfig and packaging, plus each package's `METADATA` (Werkzeug's test client reads its own version through `importlib.metadata`). pytest 8.4 imports Pygments at start-up, so we pin **8.3.5**, the same version as Pyodide.

## Chosen approach

- **Feedback runs (visible tests):** in the browser, inside a Pyodide Web Worker, a fresh interpreter namespace per run, the worker terminated on timeout. No server cost and unlimited runs.
- **Official score (visible + hidden):** on the server via Judge0, using the pack's own copies of every test and `conftest.py`. Candidate edits to tests can't change the score ("original tests restored on submit"). Hidden tests and the reference never leave the server. Each submit counts toward the shared daily judge limit.
- **Mini-Flask fallback:** not needed. Real Flask runs in both places.

## Limits

- The public Judge0 CE is shared and rate-limited, so official grading can queue or fail. The UI then says the score isn't official yet, and the browser result is shown as "self-run".
- Spring Boot / Java framework packs can't run free in the browser and are not offered.
