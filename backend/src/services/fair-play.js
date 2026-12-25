import { and, asc, desc, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { wpmOf } from '../../../shared/race.js';
import { playerStats, rankedGameLogs, runs, strikes, users } from '../db/schema.js';

// Who is typing? All of this stays on the server, so nobody can read in the browser what we look at.
// A wrong ban is worse than a cheat we miss: every limit is well away from what hands do.

const DAY_MS = 24 * 60 * 60 * 1000;
/** Nobody has typed this fast for a whole race: the records are around 300 and 150. */
const TOP_WPM = { keys: 320, thumbs: 200 };
/** With fewer letters there is no rhythm to speak of, and nothing to win either. */
const ENOUGH = 60;

const gapsOf = (keys) => keys.slice(1).map((t, i) => t - keys[i]);

/**
 * A person is uneven in one way: mostly quick, now and then much slower. A script is even, or it adds random
 * time, and then every gap between its shortest and its longest is just as likely.
 */
export function looksScripted(keys) {
	if (keys.length < ENOUGH) return false;
	const gaps = gapsOf(keys);
	const average = (of) => gaps.reduce((sum, gap) => sum + of(gap), 0) / gaps.length;
	const mean = average((gap) => gap);
	const spread = Math.sqrt(average((gap) => (gap - mean) ** 2));
	if (spread / mean < 0.15) return true;
	const lean = average((gap) => ((gap - mean) / spread) ** 3); // above 0: a tail of slow ones
	const tails = average((gap) => ((gap - mean) / spread) ** 4); // 1.8 when all are as likely, 3 for a bell
	return lean < 0.25 && (tails < 2.2 || spread / mean < 0.25);
}

/** The same race again, to the millisecond. Hands never do that; a recording that is played back does. */
export function isCopy(keys, other) {
	const [a, b] = [gapsOf(keys), gapsOf(other)];
	const length = Math.min(a.length, b.length);
	if (length < ENOUGH - 1) return false;
	let same = 0;
	for (let i = 0; i < length; i++) if (a[i] === b[i]) same += 1;
	return same / length > 0.6;
}

/** What is wrong with these keys: "fast", "script" or "copy", or null when a person can have typed them. `known` are races to compare with. */
export function judge(keys, { device, seconds, known = [] }) {
	if (wpmOf(keys.length, seconds * 1000) > TOP_WPM[device]) return 'fast';
	if (looksScripted(keys)) return 'script';
	return known.some((other) => isCopy(keys, other)) ? 'copy' : null;
}

/** Someone's last races, to see whether they play one of them back. */
export async function lastRaces(db, { userId, device }) {
	const rows = await db
		.select({ keys: runs.keys })
		.from(runs)
		.where(and(eq(runs.userId, userId), eq(runs.device, device)))
		.orderBy(desc(runs.createdAt))
		.limit(20);
	return rows.map(({ keys }) => keys);
}

// ----- warnings and bans -----

const FORGET_MS = 90 * DAY_MS;
const BAN_MS = 7 * DAY_MS;
const FOREVER = Date.parse('9999-12-31T00:00:00Z');
/** How far back the points a cheater took are given back. */
const REFUND_MS = 30 * DAY_MS;

/**
 * Where that leaves them: a warning, a last warning, a week out, and then for good. Ninety clean days wipe the slate.
 * `times` are when they were caught, oldest first. Null when there is nothing to say.
 */
export function standingOf(times, now = Date.now()) {
	let [count, at, until] = [0, -Infinity, 0];
	for (const time of times) {
		if (time - at > FORGET_MS && until !== FOREVER) count = 0;
		count += 1;
		at = time;
		if (count === 3) until = time + BAN_MS;
		if (count > 3) until = FOREVER;
	}
	if (!count || (now - at > FORGET_MS && until !== FOREVER)) return null;
	return { strikes: count, at, until: until > now ? until : null, forever: until === FOREVER };
}

export async function readStanding(db, userId, now = Date.now()) {
	const rows = await db.select({ at: strikes.createdAt }).from(strikes).where(eq(strikes.userId, userId)).orderBy(asc(strikes.createdAt));
	return standingOf(rows.map(({ at }) => at.getTime()), now);
}

/** Only people who may race. For a query that has `users` in it. */
export const notBanned = (now = new Date()) => or(isNull(users.bannedUntil), lte(users.bannedUntil, now));

/** Gives everyone their points back that they lost to this person lately, and takes back what this person won. */
function refunds(db, userId, since) {
	const theirs = sql`refunded = 0 and created_at >= ${since}`;
	const lost = sql`from ranked_game_logs where opponent_id = ${userId} and rating_after < rating_before and ${theirs}`;
	const won = sql`from ranked_game_logs where user_id = ${userId} and rating_after > rating_before and ${theirs}`;
	const stats = (rating, where) => db.update(playerStats).set({ rating }).where(where);
	return [
		stats(sql`rating + coalesce((select sum(rating_before - rating_after) ${lost} and user_id = player_stats.user_id and device = player_stats.device), 0)`, sql`user_id in (select user_id ${lost})`),
		stats(sql`max(100, rating - coalesce((select sum(rating_after - rating_before) ${won} and device = player_stats.device), 0))`, sql`user_id = ${userId}`),
		// users keeps the better rating of the two devices
		db
			.update(users)
			.set({ rating: sql`(select max(rating) from player_stats where user_id = users.id)` })
			.where(sql`id in (select user_id ${lost}) or (id = ${userId} and exists (select 1 from player_stats where user_id = ${userId}))`),
		db.update(rankedGameLogs).set({ refunded: 1 }).where(sql`(opponent_id = ${userId} or user_id = ${userId}) and ${theirs}`),
	];
}

/** Writes down that someone was caught, and bans them when it is time for that. Safe to call again with the same `id`. */
export async function strike(db, { id, userId, device, reason, keys, now = Date.now() }) {
	await db.insert(strikes).values({ id, userId, device, reason, keys, createdAt: new Date(now) }).onConflictDoNothing();
	const standing = await readStanding(db, userId, now);
	if (standing?.until) {
		await db.batch([
			db.update(users).set({ bannedUntil: new Date(standing.until) }).where(eq(users.id, userId)),
			...refunds(db, userId, Math.floor((now - REFUND_MS) / 1000)),
		]);
	}
	return standing;
}
