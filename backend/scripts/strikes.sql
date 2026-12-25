-- Who was caught cheating lately, and why.
--   npx wrangler d1 execute typiks --remote --file scripts/strikes.sql
-- reason: "fast" is faster than anyone alive, "script" has the rhythm of a program, "copy" is an old race played back.
--
-- When it was really them, take the row away and let them race again (their username goes in twice):
--   delete from strikes where user_id = (select id from users where username = '…');
--   update users set banned_until = null where username = '…';
SELECT users.username, strikes.reason, strikes.device,
	round(json_array_length(strikes.keys) / 5.0 * 4) AS wpm,
	datetime(strikes.created_at, 'unixepoch') AS caught_at,
	datetime(users.banned_until, 'unixepoch') AS banned_until
FROM strikes JOIN users ON users.id = strikes.user_id
ORDER BY strikes.created_at DESC LIMIT 100;
