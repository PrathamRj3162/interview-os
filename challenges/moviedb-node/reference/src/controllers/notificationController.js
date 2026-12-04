const { HttpError } = require("../router");

function notificationController(notifications) {
  return {
    list({ user }) { return { body: notifications.forUser(user.id) }; },
    unreadCount({ user }) { return { body: { count: notifications.countUnread(user.id) } }; },
    markRead({ params, user }) {
      const n = notifications.findById(params.id);
      if (!n || n.userId !== user.id) throw new HttpError(404, "notification not found");
      n.read = true;
      return { body: n };
    },
  };
}
module.exports = { notificationController };
