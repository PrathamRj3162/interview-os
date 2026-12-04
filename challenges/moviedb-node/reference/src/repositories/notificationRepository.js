function notificationRepository(db, now) {
  return {
    create(userId, movieId, type) {
      const n = { id: db.seq.notification++, userId, movieId, type, read: false, createdAt: now().toISOString() };
      db.notifications.push(n);
      return n;
    },
    forUser(userId) {
      return db.notifications.filter((n) => n.userId === userId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id));
    },
    countUnread(userId) { return db.notifications.filter((n) => n.userId === userId && !n.read).length; },
    findById(id) { return db.notifications.find((n) => String(n.id) === String(id)) ?? null; },
  };
}
module.exports = { notificationRepository };
