-- One rating per kind of keyboard: phones only race phones.
CREATE TABLE player_stats (
	user_id text NOT NULL,
	device text NOT NULL,
	rating integer NOT NULL DEFAULT 800,
	races integer NOT NULL DEFAULT 0,
	wins integer NOT NULL DEFAULT 0,
	losses integer NOT NULL DEFAULT 0,
	draws integer NOT NULL DEFAULT 0,
	best_wpm real NOT NULL DEFAULT 0,
	updated_at integer NOT NULL,
	PRIMARY KEY (user_id, device)
);
CREATE INDEX player_stats_rating_idx ON player_stats (device, rating DESC);
CREATE INDEX player_stats_best_idx ON player_stats (device, best_wpm DESC);

-- 15 seconds is the only ranked race now, so that rating carries over. Every race so far counts as a keyboard race.
INSERT INTO player_stats (user_id, device, rating, races, wins, losses, draws, updated_at)
SELECT user_id, 'keys', rating, games_played, games_won, games_lost, games_drawn, updated_at
FROM user_mode_stats WHERE mode_seconds = 15 AND games_played > 0;

-- Races key by key, so someone can race them later. keys is a JSON list of ms after the start.
CREATE TABLE runs (
	id text PRIMARY KEY NOT NULL,
	user_id text NOT NULL,
	device text NOT NULL,
	kind text NOT NULL,
	seconds integer NOT NULL,
	seed integer NOT NULL,
	words_version integer NOT NULL,
	wpm real NOT NULL,
	accuracy real NOT NULL,
	keys text NOT NULL,
	created_at integer NOT NULL
);
CREATE INDEX runs_ghost_idx ON runs (device, seconds, words_version, wpm);
CREATE INDEX runs_user_idx ON runs (user_id, created_at);

ALTER TABLE ranked_game_logs ADD COLUMN device text NOT NULL DEFAULT 'keys';
ALTER TABLE ranked_game_logs ADD COLUMN wpm real;
CREATE INDEX ranked_game_logs_pair_idx ON ranked_game_logs (user_id, opponent_id);
