-- Leaderboard sorts by rating.
CREATE INDEX IF NOT EXISTS users_rating_idx ON users (rating DESC);

-- Username lookups are case-insensitive everywhere; this index makes them
-- fast and stops "Bob" and "bob" from racing each other into the table.
-- If this fails on prod, there are already case-duplicate usernames to clean up:
--   SELECT lower(username), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique ON users (lower(username));
