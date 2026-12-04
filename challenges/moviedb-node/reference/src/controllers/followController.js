const { HttpError } = require("../router");

function followController(db, follows) {
  const star = (id) => {
    const s = db.stars.find((x) => x.id === id);
    if (!s) throw new HttpError(404, "star not found");
    return s;
  };
  return {
    follow({ params, user }) {
      const s = star(params.id);
      if (follows.exists(user.id, s.id)) return { status: 200, body: { following: true } };
      follows.add(user.id, s.id);
      return { status: 201, body: { following: true } };
    },
    unfollow({ params, user }) {
      const s = star(params.id);
      follows.remove(user.id, s.id);
      return { status: 204, body: null };
    },
    list({ user }) { return { body: { starIds: follows.starsFollowedBy(user.id) } }; },
  };
}
module.exports = { followController };
