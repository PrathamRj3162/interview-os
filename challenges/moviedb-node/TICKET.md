# TICKET MDB-2207 — notifications are a mess after the "stars v2" refactor
Make the failing tests pass without editing tests. README is the contract.
- Followers hear about new movies but not when they launch.
- The unread badge shows a huge number for everyone.
- Some users get the same notification two or three times.
- Security: a normal user managed to add a movie.
- Marking a notification as read always says not found.
- Users still get notifications after unfollowing.
