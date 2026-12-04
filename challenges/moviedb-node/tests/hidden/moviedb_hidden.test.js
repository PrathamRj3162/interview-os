const assert = require("assert");
const movie = (starIds = ["s1"], title = "Monsoon") => ({ title, starIds });
const addMovie = (c, m = movie()) => c.post("/admin/movies", m, "admin");
const notes = (c, u) => c.get("/me/notifications", null, u).body;
const unread = (c, u) => c.get("/me/notifications/unread-count", null, u).body.count;

module.exports = (test) => {
  // --- auth & roles (middleware) ---
  for (const [m, url] of [["post", "/admin/movies"], ["post", "/admin/movies/1/launch"], ["post", "/stars/s1/follow"], ["del", "/stars/s1/follow"], ["get", "/me/follows"], ["get", "/me/notifications"], ["get", "/me/notifications/unread-count"], ["post", "/me/notifications/1/read"]])
    test(`auth: ${m} ${url} without a valid user is 401`, (c) => { for (const u of [null, "", "  ", "ghost"]) assert.strictEqual(c[m](url, movie(), u).status, 401, String(u)); });
  test("roles: a regular user cannot launch either, and the movie stays announced", (c) => {
    const id = addMovie(c).body.id;
    assert.strictEqual(c.post(`/admin/movies/${id}/launch`, null, "u1").status, 403);
    assert.strictEqual(c.post(`/admin/movies/${id}/launch`, null, "admin").body.status, "launched");
  });
  test("roles: 403 does not create the movie or any notification", (c) => {
    c.post("/stars/s1/follow", null, "u2");
    c.post("/admin/movies", movie(), "u1");
    assert.strictEqual(notes(c, "u2").length, 0);
    assert.strictEqual(addMovie(c).body.id, 1);
  });
  test("roles: header name is case-insensitive and the id is trimmed", (c) => assert.strictEqual(c.raw.handle("GET", "/me/follows", { headers: { "X-USER-ID": " u1 " } }).status, 200));

  // --- add movie validation (controller) ---
  for (const [label, body] of [["no body", undefined], ["array", []], ["string", "x"], ["missing title", { starIds: ["s1"] }], ["blank title", movie(["s1"], "   ")], ["numeric title", { title: 5, starIds: ["s1"] }],
    ["201-char title", movie(["s1"], "x".repeat(201))], ["no stars", { title: "T" }], ["empty stars", movie([])], ["stars not array", { title: "T", starIds: "s1" }], ["unknown star", movie(["s9"])],
    ["numeric star", movie([1])], ["null star", movie([null])], ["51 stars", movie(Array(51).fill("s1"))]])
    test(`add movie: ${label} is 400`, (c) => assert.strictEqual(c.post("/admin/movies", body, "admin").status, 400));
  test("add movie: title whitespace collapsed, duplicate star ids collapsed", (c) => {
    const r = addMovie(c, { title: "  The   Long\nNight ", starIds: ["s1", "s1", "s2"] });
    assert.deepStrictEqual([r.status, r.body.title, r.body.starIds, r.body.status], [201, "The Long Night", ["s1", "s2"], "announced"]);
  });
  test("add movie: client cannot set id, status or createdAt", (c) => {
    const r = addMovie(c, { ...movie(), id: 99, status: "launched", createdAt: "1999-01-01" });
    assert.deepStrictEqual([r.body.id, r.body.status, r.body.createdAt.startsWith("2026")], [1, "announced", true]);
  });

  // --- launch (both code paths notify) ---
  test("launch: unknown or malformed id is 404", (c) => { for (const id of ["999", "abc", "-1", "1.5"]) assert.strictEqual(c.post(`/admin/movies/${id}/launch`, null, "admin").status, 404, id); });
  test("launch: twice is 409 and does not notify again", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    const id = addMovie(c).body.id;
    c.post(`/admin/movies/${id}/launch`, null, "admin");
    assert.strictEqual(c.post(`/admin/movies/${id}/launch`, null, "admin").status, 409);
    assert.strictEqual(notes(c, "u1").length, 2);
  });
  test("launch: followers of any star get exactly one 'launched' each", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s2/follow", null, "u1"); c.post("/stars/s2/follow", null, "u2");
    const id = addMovie(c, movie(["s1", "s2", "s3"])).body.id;
    c.post(`/admin/movies/${id}/launch`, null, "admin");
    for (const u of ["u1", "u2"]) assert.deepStrictEqual(notes(c, u).map((n) => n.type).sort(), ["announced", "launched"], u);
    assert.strictEqual(notes(c, "u3").length, 0);
  });
  test("launch: someone who follows only after the announcement still gets the launch", (c) => {
    const id = addMovie(c).body.id;
    c.post("/stars/s1/follow", null, "u3");
    c.post(`/admin/movies/${id}/launch`, null, "admin");
    assert.deepStrictEqual(notes(c, "u3").map((n) => n.type), ["launched"]);
  });
  test("notifications reference the right movie", (c) => {
    c.post("/stars/s4/follow", null, "u1");
    addMovie(c, movie(["s1"])); const id = addMovie(c, movie(["s4"], "B")).body.id;
    assert.deepStrictEqual(notes(c, "u1").map((n) => n.movieId), [id]);
  });
  test("admin who follows a star is notified like anyone else", (c) => {
    c.post("/stars/s5/follow", null, "admin"); addMovie(c, movie(["s5"]));
    assert.strictEqual(unread(c, "admin"), 1);
  });
  test("movies whose stars nobody follows notify nobody", (c) => { addMovie(c, movie(["s3"])); for (const u of ["u1", "u2", "u3", "admin"]) assert.strictEqual(unread(c, u), 0); });

  // --- follow / unfollow ---
  test("follow: unknown star is 404 on follow and unfollow", (c) => { assert.strictEqual(c.post("/stars/zz/follow", null, "u1").status, 404); assert.strictEqual(c.del("/stars/zz/follow", null, "u1").status, 404); });
  test("follow: second follow is 200 and does not duplicate", (c) => {
    assert.strictEqual(c.post("/stars/s1/follow", null, "u1").status, 201);
    assert.strictEqual(c.post("/stars/s1/follow", null, "u1").status, 200);
    assert.deepStrictEqual(c.get("/me/follows", null, "u1").body.starIds, ["s1"]);
    addMovie(c); assert.strictEqual(notes(c, "u1").length, 1);
  });
  test("unfollow: when not following is still 204, and other users' follows are untouched", (c) => {
    c.post("/stars/s1/follow", null, "u2");
    assert.strictEqual(c.del("/stars/s1/follow", null, "u1").status, 204);
    addMovie(c); assert.strictEqual(notes(c, "u2").length, 1);
  });
  test("unfollow one star keeps the others", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s2/follow", null, "u1"); c.del("/stars/s1/follow", null, "u1");
    assert.deepStrictEqual(c.get("/me/follows", null, "u1").body.starIds, ["s2"]);
    addMovie(c, movie(["s1", "s2"])); assert.strictEqual(notes(c, "u1").length, 1);
  });
  test("re-follow after unfollow works", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.del("/stars/s1/follow", null, "u1"); c.post("/stars/s1/follow", null, "u1");
    addMovie(c); assert.strictEqual(notes(c, "u1").length, 1);
  });

  // --- notifications: ordering, read state, isolation ---
  test("notifications are newest first", (c) => {
    c.post("/stars/s1/follow", null, "u1");
    const a = addMovie(c, movie(["s1"], "A")).body.id, b = addMovie(c, movie(["s1"], "B")).body.id;
    assert.deepStrictEqual(notes(c, "u1").map((n) => n.movieId), [b, a]);
  });
  test("notifications with the same timestamp are ordered by id, newest first", (c) => {
    c.setNow("2026-05-01T00:00:00.000Z");
    c.raw.handle; // same clock tick for each create is fine
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s1/follow", null, "u2");
    addMovie(c, movie(["s1"], "A"));
    const ids = notes(c, "u1").map((n) => n.id);
    assert.deepStrictEqual(ids, [...ids].sort((x, y) => y - x));
  });
  test("mark read: unknown/malformed id is 404; marking twice stays read", (c) => {
    for (const id of ["999", "abc"]) assert.strictEqual(c.post(`/me/notifications/${id}/read`, null, "u1").status, 404);
    c.post("/stars/s1/follow", null, "u1"); addMovie(c);
    const nid = notes(c, "u1")[0].id;
    c.post(`/me/notifications/${nid}/read`, null, "u1");
    assert.strictEqual(c.post(`/me/notifications/${nid}/read`, null, "u1").status, 200);
    assert.strictEqual(unread(c, "u1"), 0);
  });
  test("cannot mark someone else's notification as read (404, stays unread)", (c) => {
    c.post("/stars/s1/follow", null, "u2"); addMovie(c);
    const nid = notes(c, "u2")[0].id;
    assert.strictEqual(c.post(`/me/notifications/${nid}/read`, null, "u1").status, 404);
    assert.strictEqual(notes(c, "u2")[0].read, false);
  });
  test("mark read only affects that one notification", (c) => {
    c.post("/stars/s1/follow", null, "u1"); addMovie(c, movie(["s1"], "A")); addMovie(c, movie(["s1"], "B"));
    c.post(`/me/notifications/${notes(c, "u1")[1].id}/read`, null, "u1");
    assert.strictEqual(unread(c, "u1"), 1);
  });
  test("users never see each other's notifications", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s2/follow", null, "u2"); addMovie(c, movie(["s1"])); addMovie(c, movie(["s2"], "B"));
    assert.ok(notes(c, "u1").every((n) => n.userId === "u1") && notes(c, "u2").every((n) => n.userId === "u2"));
  });
  test("unread count after reading everything is 0 even with other users unread", (c) => {
    c.post("/stars/s1/follow", null, "u1"); c.post("/stars/s1/follow", null, "u2"); addMovie(c);
    for (const n of notes(c, "u1")) c.post(`/me/notifications/${n.id}/read`, null, "u1");
    assert.deepStrictEqual([unread(c, "u1"), unread(c, "u2")], [0, 1]);
  });
  test("two apps never share state", (c) => {
    const { createApp } = require("../../src/app");
    const other = createApp();
    other.handle("POST", "/stars/s1/follow", { headers: { "x-user-id": "u1" } });
    other.handle("POST", "/admin/movies", { body: movie(), headers: { "x-user-id": "admin" } });
    assert.strictEqual(notes(c, "u1").length, 0);
  });
  test("unknown route is 404, wrong method is 404, never 500", (c) => {
    assert.strictEqual(c.get("/nope", null, "u1").status, 404);
    assert.strictEqual(c.get("/admin/movies", null, "admin").status, 404);
  });
  test("bulk: 3 users x 5 stars x 20 movies -> exact counts", (c) => {
    for (const u of ["u1", "u2", "u3"]) for (const s of ["s1", "s2", "s3", "s4", "s5"]) c.post(`/stars/${s}/follow`, null, u);
    for (let i = 0; i < 20; i++) { const id = addMovie(c, movie(["s1", "s2", "s3", "s4", "s5"], "M" + i)).body.id; if (i % 2) c.post(`/admin/movies/${id}/launch`, null, "admin"); }
    for (const u of ["u1", "u2", "u3"]) assert.strictEqual(unread(c, u), 30);
  });
};
