-- The last eight weeks, newest first. `npm run usage` runs this on the live database.
WITH people AS (
	SELECT date(day, 'weekday 0', '-6 days') AS week, user_id,
		sum(live + solo + room + daily) AS races, sum(live) AS live, sum(solo) AS solo, sum(room) AS room, sum(daily) AS daily,
		max(device = 'thumbs') AS phone
	FROM usage_days WHERE day >= date('now', '-56 days') GROUP BY 1, 2
)
SELECT week,
	count(*) AS racers,
	sum(races >= 3) AS three_or_more,
	round(100.0 * sum(races >= 3) / count(*)) AS three_or_more_pct,
	round(100.0 * sum(EXISTS (SELECT 1 FROM people AS before WHERE before.user_id = people.user_id AND before.week = date(people.week, '-7 days'))) / count(*)) AS also_last_week_pct,
	(SELECT count(*) FROM users WHERE date(created_at, 'unixepoch', 'weekday 0', '-6 days') = week) AS new_players,
	sum(live) AS live_races, sum(solo) AS solo_races, sum(room) AS room_races, sum(daily) AS daily_races,
	sum(phone) AS on_a_phone
FROM people GROUP BY week ORDER BY week DESC;
