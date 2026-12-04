function followRepository(db) {
  return {
    exists(userId, starId) { return db.follows.some((f) => f.userId === userId && f.starId === starId); },
    add(userId, starId) { db.follows.push({ userId, starId }); },
    remove(userId, starId) { db.follows = db.follows.filter((f) => !(f.userId === userId && f.starId === starId)); },
    followersOfAny(starIds) { return db.follows.filter((f) => starIds.includes(f.starId)).map((f) => f.userId); },
    starsFollowedBy(userId) { return db.follows.filter((f) => f.userId === userId).map((f) => f.starId); },
  };
}
module.exports = { followRepository };
