/** In-memory "database". One per app instance, created fresh for every test. */
function createDb() {
  return {
    users: [
      { id: "u1", name: "Asha", role: "user" },
      { id: "u2", name: "Bilal", role: "user" },
      { id: "u3", name: "Chen", role: "user" },
      { id: "admin", name: "Ops", role: "admin" },
    ],
    stars: [
      { id: "s1", name: "Lead Actor" }, { id: "s2", name: "Co-star" }, { id: "s3", name: "Director" },
      { id: "s4", name: "Cameo" }, { id: "s5", name: "Composer" },
    ],
    movies: [],
    follows: [],        // { userId, starId }
    notifications: [],  // { id, userId, movieId, type: "announced" | "launched", read, createdAt }
    seq: { movie: 1, notification: 1 },
  };
}
module.exports = { createDb };
