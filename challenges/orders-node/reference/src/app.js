const { createRouter } = require("./router");
const { registerOrders } = require("./routes/orders");

/** One app = one in-memory store. `now` is injectable so date logic is testable. */
function createApp({ now = () => new Date() } = {}) {
  const store = { orders: [], nextId: 1 };
  const router = createRouter();
  registerOrders(router, store, now);
  return router;
}
module.exports = { createApp };
