const assert = require("assert");
const movie = (starIds = ["s1"], title = "Monsoon") => ({ title, starIds });
const addMovie = (c, m = movie()) => c.post("/admin/movies", m, "admin");
const unread = (c, user) => c.get("/me/notifications/unread-count", null, user).body.count;

module.exports = (test) => {
  test("launching a movie notifies followers of its stars", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    const id = addMovie(c).body.id;
    c.post(`/admin/movies/${id}/launch`, null, "admin");
    assert.deepStrictEqual(c.get("/me/notifications", null, "u1").body.map((n) => n.type), ["launched", "announced"]);
  });
  test("unread count only counts my notifications", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    c.post("/stars/s2/follow", null, "u2");
    addMovie(c, movie(["s1"])); addMovie(c, movie(["s2"], "Second")); addMovie(c, movie(["s2"], "Third"));
    assert.deepStrictEqual([unread(c, "u1"), unread(c, "u2"), unread(c, "u3")], [1, 2, 0]);
  });
  test("following two stars of one movie gives one notification", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s2/follow", null, "u1");
    addMovie(c, movie(["s1", "s2"]));
    assert.strictEqual(c.get("/me/notifications", null, "u1").body.length, 1);
  });
  test("a regular user cannot add a movie", (c) => {
    assert.strictEqual(c.post("/admin/movies", movie(), "u1").status, 403);
  });
  test("marking a notification as read works", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    addMovie(c);
    const nid = c.get("/me/notifications", null, "u1").body[0].id;
    assert.strictEqual(c.post(`/me/notifications/${nid}/read`, null, "u1").status, 200);
    assert.strictEqual(unread(c, "u1"), 0);
  });
  test("after unfollowing, new movies don't notify", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    assert.strictEqual(c.del("/stars/s1/follow", null, "u1").status, 204);
    addMovie(c);
    assert.strictEqual(c.get("/me/notifications", null, "u1").body.length, 0);
  });
  test("following the same star twice is a no-op", (c) => {
    assert.strictEqual(c.post("/stars/s1/follow", null, "u1").status, 201);
    assert.strictEqual(c.post("/stars/s1/follow", null, "u1").status, 200);
    assert.deepStrictEqual(c.get("/me/follows", null, "u1").body.starIds, ["s1"]);
  });
};
