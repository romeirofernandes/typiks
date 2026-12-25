-- How much each player raced on each day, to see whether people come back.
CREATE TABLE usage_days (
	day text NOT NULL,
	user_id text NOT NULL,
	device text NOT NULL,
	live integer NOT NULL DEFAULT 0,
	solo integer NOT NULL DEFAULT 0,
	room integer NOT NULL DEFAULT 0,
	daily integer NOT NULL DEFAULT 0,
	PRIMARY KEY (day, user_id, device)
);
