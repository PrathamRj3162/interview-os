# Vendored Python libraries (pure-Python sources only)

Shipped to the free Judge0 runner for official grading of repo challenges (the image has no Flask or pytest).
Pinned to match the browser runner (Pyodide 0.28.3 bundles pytest 8.3.5): Flask 3.1.3, Werkzeug 3.1.9,
Jinja2 3.1.6, MarkupSafe 3.0.4 (pure-Python fallback), itsdangerous 2.2.0, Click 8.1.8, Blinker 1.9.0,
pytest 8.3.5, pluggy 1.6.0, iniconfig 2.1.0, packaging 26.3. Licences (BSD-3-Clause, MIT, Apache-2.0/BSD) are kept
in each `*.dist-info` folder. `public/py/*.whl` are the four wheels Pyodide doesn't include (SHA-256 in
`scripts/build-packs.mts`).
