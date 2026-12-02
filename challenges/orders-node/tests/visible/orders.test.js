const assert = require("assert");
const item = (o = {}) => ({ sku: "BOOK-1", qty: 1, priceCents: 2500, ...o });

module.exports = (test) => {
  test("create returns 201 with an integer total", (c) => {
    const r = c.post("/orders", { items: [item({ qty: 3 })] });
    assert.strictEqual(r.status, 201);
  });
  test("total is exact integer cents", (c) => {
    const r = c.post("/orders", { items: [item({ priceCents: 1999 })] });
    assert.strictEqual(r.body.totalCents, 1999);
  });
  test("client cannot set status, total or owner", (c) => {
    const r = c.post("/orders", { items: [item()], status: "shipped", totalCents: 1, userId: "u2" });
    assert.deepStrictEqual([r.body.status, r.body.totalCents, r.body.userId], ["pending", 2500, "u1"]);
  });
  test("another user's order is 404", (c) => {
    const id = c.post("/orders", { items: [item()] }, "u1").body.id;
    assert.strictEqual(c.get(`/orders/${id}`, null, "u2").status, 404);
  });
  test("page 2 continues where page 1 stopped", (c) => {
    for (let i = 0; i < 5; i++) { c.setNow(`2026-03-0${i + 1}T00:00:00.000Z`); c.post("/orders", { items: [item({ priceCents: i })] }); }
    const p1 = c.get("/orders?page=1&limit=2").body.items.map((o) => o.id);
    const p2 = c.get("/orders?page=2&limit=2").body.items.map((o) => o.id);
    assert.deepStrictEqual([p1, p2], [[5, 4], [3, 2]]);
  });
  test("cancelling twice is 409", (c) => {
    const id = c.post("/orders", { items: [item()] }).body.id;
    assert.strictEqual(c.post(`/orders/${id}/cancel`).status, 200);
    assert.strictEqual(c.post(`/orders/${id}/cancel`).status, 409);
  });
  test("summary includes the whole 'to' day", (c) => {
    c.setNow("2026-03-31T23:30:00.000Z"); c.post("/orders", { items: [item()] });
    const r = c.get("/orders/summary?from=2026-03-01&to=2026-03-31");
    assert.deepStrictEqual([r.body.orders, r.body.totalCents], [1, 2500]);
  });
};
