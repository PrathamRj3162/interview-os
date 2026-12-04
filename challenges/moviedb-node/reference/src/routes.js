const { authenticate, requireAdmin } = require("./middleware/auth");

/** Wires routes → middleware → controllers. `auth` runs first on every route; `admin` adds the role check. */
function registerRoutes(router, db, c) {
  const auth = (handler) => (req) => handler({ ...req, user: authenticate(db, req.headers) });
  const admin = (handler) => auth((req) => { requireAdmin(req.user); return handler(req); });

  router.post("/admin/movies", admin(c.movies.addMovie));
  router.post("/admin/movies/:id/launch", admin(c.movies.launchMovie));
  router.post("/stars/:id/follow", auth(c.follows.follow));
  router.delete("/stars/:id/follow", auth(c.follows.unfollow));
  router.get("/me/follows", auth(c.follows.list));
  router.get("/me/notifications", auth(c.notifications.list));
  router.get("/me/notifications/unread-count", auth(c.notifications.unreadCount));
  router.post("/me/notifications/:id/read", auth(c.notifications.markRead));
}
module.exports = { registerRoutes };
