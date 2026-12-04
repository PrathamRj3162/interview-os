const { createRouter } = require("./router");
const { createDb } = require("./db");
const { movieRepository } = require("./repositories/movieRepository");
const { followRepository } = require("./repositories/followRepository");
const { notificationRepository } = require("./repositories/notificationRepository");
const { notificationService } = require("./services/notificationService");
const { adminMovieController } = require("./controllers/adminMovieController");
const { followController } = require("./controllers/followController");
const { notificationController } = require("./controllers/notificationController");
const { registerRoutes } = require("./routes");

/** Builds a fresh app: one in-memory db, repositories, services and controllers. `now` is injectable for tests. */
function createApp({ now = () => new Date() } = {}) {
  const db = createDb();
  const movies = movieRepository(db, now), follows = followRepository(db), notifications = notificationRepository(db, now);
  const notifier = notificationService(follows, notifications);
  const router = createRouter();
  registerRoutes(router, db, {
    movies: adminMovieController(db, movies, notifier),
    follows: followController(db, follows),
    notifications: notificationController(notifications),
  });
  return router;
}
module.exports = { createApp };
