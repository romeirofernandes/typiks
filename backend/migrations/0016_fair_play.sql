-- Every time someone was caught not typing themselves. Taking a row away takes the warning back. keys is what they
-- "typed", to look at when they say it was really them.
CREATE TABLE strikes (
	id text PRIMARY KEY NOT NULL,
	user_id text NOT NULL,
	device text NOT NULL,
	reason text NOT NULL,
	keys text NOT NULL,
	created_at integer NOT NULL
);
CREATE INDEX strikes_user_idx ON strikes (user_id, created_at);

ALTER TABLE users ADD COLUMN banned_until integer;
-- 1 when the points of this race were given back, because the other one was banned
ALTER TABLE ranked_game_logs ADD COLUMN refunded integer NOT NULL DEFAULT 0;
