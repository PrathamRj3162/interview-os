const { HttpError } = require("../router");

/** Resolves the caller from the X-User-Id header. Unknown or missing id = 401. */
function authenticate(db, headers) {
  const id = typeof headers["x-user-id"] === "string" ? headers["x-user-id"].trim() : "";
  const user = id && db.users.find((u) => u.id === id);
  if (!user) throw new HttpError(401, "sign in required");
  return user;
}

function requireAdmin(user) {
  if (user.role !== "admin") throw new HttpError(403, "admins only");
  return user;
}

module.exports = { authenticate, requireAdmin };
