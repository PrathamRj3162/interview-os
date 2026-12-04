/** Notifies every user who follows at least one star of the movie — exactly once per user per event. */
function notificationService(follows, notifications) {
  return {
    notifyFollowers(movie, type) {
      const recipients = [...new Set(follows.followersOfAny(movie.starIds))];
      return recipients.map((userId) => notifications.create(userId, movie.id, type));
    },
  };
}
module.exports = { notificationService };
