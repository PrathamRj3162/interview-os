const { HttpError } = require("../router");

const MAX_LIMIT = 50;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function requireUser(headers) {
  const id = typeof headers["x-user-id"] === "string" ? headers["x-user-id"].trim() : "";
  if (!id) throw new HttpError(401, "x-user-id header required");
  return id;
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function parseItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) throw new HttpError(400, "items must be a non-empty array (max 100)");
  return items.map((it) => {
    if (!it || typeof it !== "object" || typeof it.sku !== "string" || !it.sku.trim()) throw new HttpError(400, "each item needs a sku");
    if (!isInt(it.qty, 1, 100)) throw new HttpError(400, "qty must be an integer 1..100");
    if (!isInt(it.priceCents, 0, 10_000_000)) throw new HttpError(400, "priceCents must be a non-negative integer");
    return { sku: it.sku.trim(), qty: it.qty, priceCents: it.priceCents };
  });
}

function parseDay(s, name) {
  if (typeof s !== "string" || !DATE.test(s)) throw new HttpError(400, `${name} must be YYYY-MM-DD`);
  const d = new Date(s + "T00:00:00.000Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new HttpError(400, `${name} is not a real date`);
  return d;
}

function registerOrders(router, store, now) {
  const own = (userId, id) => {
    const o = store.orders.find((x) => String(x.id) === String(id));
    if (!o || o.userId !== userId) throw new HttpError(404, "order not found"); // 404 (not 403): don't reveal it exists
    return o;
  };

  router.post("/orders", ({ body, headers }) => {
    const userId = requireUser(headers);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "JSON object body required");
    const items = parseItems(body.items);
    let total = 0;
    for (const item of items) total += item.priceCents * item.qty;
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
    const order = { id: store.nextId++, userId, items, note, totalCents: total, status: "pending", createdAt: now().toISOString() };
    store.orders.push(order);
    return { status: 201, body: order };
  });

  router.get("/orders/summary", ({ query, headers }) => {
    const userId = requireUser(headers);
    const from = parseDay(query.from, "from"), to = parseDay(query.to, "to");
    if (from > to) throw new HttpError(400, "from must be on or before to");
    const end = new Date(to.getTime() + 86_400_000); // inclusive: the whole `to` day
    const rows = store.orders.filter((o) => o.userId === userId && o.status !== "cancelled" && new Date(o.createdAt) >= from && new Date(o.createdAt) < end);
    return { body: { from: query.from, to: query.to, orders: rows.length, totalCents: rows.reduce((s, o) => s + o.totalCents, 0) } };
  });

  router.get("/orders", ({ query, headers }) => {
    const userId = requireUser(headers);
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 10 : Number(query.limit);
    if (!isInt(page, 1, 1e6) || !isInt(limit, 1, MAX_LIMIT)) throw new HttpError(400, `page >= 1, limit 1..${MAX_LIMIT}`);
    const mine = store.orders.filter((o) => o.userId === userId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id));
    const start = (page - 1) * limit;
    return { body: { items: mine.slice(start, start + limit), page, limit, total: mine.length } };
  });

  router.get("/orders/:id", ({ params, headers }) => ({ body: own(requireUser(headers), params.id) }));

  router.post("/orders/:id/cancel", ({ params, headers }) => {
    const o = own(requireUser(headers), params.id);
    if (o.status !== "pending") throw new HttpError(409, `cannot cancel an order that is ${o.status}`);
    o.status = "cancelled";
    return { body: o };
  });
}
module.exports = { registerOrders };
