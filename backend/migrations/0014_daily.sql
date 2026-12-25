-- One race a day, the same words for everyone. The seed is made up on the day, so nobody can know it earlier.
CREATE TABLE daily_races (
	day text PRIMARY KEY NOT NULL,
	seed integer NOT NULL
);

-- One try a day for each device. letters is null until it is finished; last_key breaks a tie.
CREATE TABLE daily_runs (
	user_id text NOT NULL,
	device text NOT NULL,
	day text NOT NULL,
	started_at integer NOT NULL,
	letters integer,
	last_key integer,
	accuracy real,
	keys text,
	PRIMARY KEY (user_id, device, day)
);
CREATE INDEX daily_runs_board_idx ON daily_runs (day, device, letters DESC, last_key);
