const assert = require("assert");
const item = (o = {}) => ({ sku: "BOOK-1", qty: 1, priceCents: 1999, ...o });
const st = (r) => r.status;

module.exports = (test) => {
  test("auth: missing or blank user header is 401 on every route", (c) => {
    for (const [m, u] of [["post", "/orders"], ["get", "/orders"], ["get", "/orders/1"], ["post", "/orders/1/cancel"], ["get", "/orders/summary?from=2026-01-01&to=2026-01-02"]])
      for (const user of [null, "", "   "]) assert.strictEqual(st(c[m](u, { items: [item()] }, user)), 401, `${m} ${u} ${JSON.stringify(user)}`);
  });
  for (const [label, body] of [["no body", undefined], ["array body", []], ["string body", "x"], ["null body", null], ["no items", {}], ["empty items", { items: [] }],
    ["items not array", { items: "a" }], ["101 items", { items: Array(101).fill(item()) }], ["null item", { items: [null] }], ["blank sku", { items: [item({ sku: "  " })] }],
    ["numeric sku", { items: [item({ sku: 5 })] }], ["qty 0", { items: [item({ qty: 0 })] }], ["qty -1", { items: [item({ qty: -1 })] }], ["qty 1.5", { items: [item({ qty: 1.5 })] }],
    ["qty '2'", { items: [item({ qty: "2" })] }], ["qty 101", { items: [item({ qty: 101 })] }], ["qty NaN-ish", { items: [item({ qty: null })] }], ["price -1", { items: [item({ priceCents: -1 })] }],
    ["price float", { items: [item({ priceCents: 19.99 })] }], ["price huge", { items: [item({ priceCents: 1e12 })] }], ["price bool", { items: [item({ priceCents: true })] }]])
    test(`validation: ${label} is 400`, (c) => assert.strictEqual(st(c.post("/orders", body)), 400));
  test("free item (price 0) is allowed", (c) => assert.strictEqual(c.post("/orders", { items: [item({ priceCents: 0 })] }).body.totalCents, 0));
  test("max qty and many items: exact integer total", (c) => assert.strictEqual(c.post("/orders", { items: Array(100).fill(item({ qty: 100, priceCents: 9_999_999 })) }).body.totalCents, 100 * 100 * 9_999_999));
  test("note is trimmed and capped; html kept as plain text", (c) => {
    const r = c.post("/orders", { items: [item()], note: "  <b>hi</b> " + "x".repeat(600) });
    assert.ok(r.body.note.startsWith("<b>hi</b>") && r.body.note.length === 500);
  });
  test("ids increase and are never reused", (c) => {
    const a = c.post("/orders", { items: [item()] }).body.id, b = c.post("/orders", { items: [item()] }).body.id;
    assert.ok(b > a);
  });
  test("idor: other user cannot cancel either, and the order stays pending", (c) => {
    const id = c.post("/orders", { items: [item()] }, "u1").body.id;
    assert.strictEqual(st(c.post(`/orders/${id}/cancel`, null, "u2")), 404);
    assert.strictEqual(c.get(`/orders/${id}`).body.status, "pending");
  });
  test("idor: list only shows own orders", (c) => {
    c.post("/orders", { items: [item()] }, "u1"); c.post("/orders", { items: [item()] }, "u2");
    assert.deepStrictEqual(c.get("/orders", null, "u2").body.items.map((o) => o.userId), ["u2"]);
  });
  test("unknown / malformed id is 404 not 500", (c) => { for (const id of ["999", "abc", "-1", "1.0", "%20"]) assert.strictEqual(st(c.get(`/orders/${id}`)), 404, id); });
  for (const q of ["page=0", "page=-1", "page=1.5", "page=abc", "limit=0", "limit=51", "limit=1000", "limit=2.5", "limit=", "page="])
    test(`pagination: ${q} is 400`, (c) => assert.strictEqual(st(c.get(`/orders?${q}`)), 400));
  test("pagination: page past the end is empty, total still correct", (c) => {
    c.post("/orders", { items: [item()] });
    const r = c.get("/orders?page=9&limit=10").body; assert.deepStrictEqual([r.items.length, r.total], [0, 1]);
  });
  test("pagination: same timestamp ties broken by id desc", (c) => {
    for (let i = 0; i < 3; i++) c.post("/orders", { items: [item()] });
    assert.deepStrictEqual(c.get("/orders").body.items.map((o) => o.id), [3, 2, 1]);
  });
  test("pagination: every order appears exactly once across pages", (c) => {
    for (let i = 0; i < 23; i++) { c.setNow(new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()); c.post("/orders", { items: [item()] }); }
    const seen = []; for (let p = 1; p <= 3; p++) seen.push(...c.get(`/orders?page=${p}&limit=10`).body.items.map((o) => o.id));
    assert.deepStrictEqual(seen.sort((a, b) => a - b), Array.from({ length: 23 }, (_, i) => i + 1));
  });
  test("cancel unknown is 404; cancelled order excluded from summary", (c) => {
    assert.strictEqual(st(c.post("/orders/77/cancel")), 404);
    const id = c.post("/orders", { items: [item()] }).body.id; c.post(`/orders/${id}/cancel`);
    assert.strictEqual(c.get("/orders/summary?from=2026-03-01&to=2026-03-31").body.totalCents, 0);
  });
  test("summary: day boundaries in UTC (00:00:00 in, next-day 00:00 out)", (c) => {
    c.setNow("2026-03-01T00:00:00.000Z"); c.post("/orders", { items: [item({ priceCents: 1 })] });
    c.setNow("2026-04-01T00:00:00.000Z"); c.post("/orders", { items: [item({ priceCents: 100 })] });
    c.setNow("2026-02-28T23:59:59.999Z"); c.post("/orders", { items: [item({ priceCents: 1000 })] });
    assert.strictEqual(c.get("/orders/summary?from=2026-03-01&to=2026-03-31").body.totalCents, 1);
  });
  test("summary: single-day range works", (c) => {
    c.setNow("2026-03-15T12:00:00.000Z"); c.post("/orders", { items: [item()] });
    assert.strictEqual(c.get("/orders/summary?from=2026-03-15&to=2026-03-15").body.orders, 1);
  });
  for (const q of ["from=2026-03-01", "to=2026-03-01", "from=2026-3-1&to=2026-03-02", "from=2026-02-30&to=2026-03-02", "from=2026-03-05&to=2026-03-01", "from=x&to=y", "from=2026-13-01&to=2026-13-02"])
    test(`summary: bad range '${q}' is 400`, (c) => assert.strictEqual(st(c.get(`/orders/summary?${q}`)), 400));
  test("summary: leap day 2028-02-29 is a real date", (c) => assert.strictEqual(st(c.get("/orders/summary?from=2028-02-29&to=2028-02-29")), 200));
  test("summary only counts own orders", (c) => {
    c.post("/orders", { items: [item()] }, "u2");
    assert.strictEqual(c.get("/orders/summary?from=2026-03-01&to=2026-03-31").body.orders, 0);
  });
  test("header name is case-insensitive", (c) => assert.strictEqual(c.raw.handle("GET", "/orders", { headers: { "x-USER-id": "u1" } }).status, 200));
  test("unknown route is 404 not 500", (c) => assert.strictEqual(st(c.get("/nope")), 404));
};
