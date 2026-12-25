import { and, desc, eq, gte, ne, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { isDevice } from '../../../shared/race.js';
import { DEFAULT_RATING } from '../config.js';
import { playerStats, rankedGameLogs, runs, users } from '../db/schema.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { readStanding } from '../services/fair-play.js';
import { normalizeUsername } from '../services/validation.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const HISTORY = 100;
const meRouter = new Hono();
meRouter.use(requireFirebaseAuth());

/** You in numbers, in one go. Speeds are null until you have raced on this device. */
meRouter.get('/', async (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	const { uid } = c.get('auth');
	const db = drizzle(c.env.DB);
	const mine = and(eq(runs.userId, uid), eq(runs.device, device));
	const reading = readStanding(db, uid);
	const [[user], [stats], [week], recent] = await db.batch([
		db.select({ username: users.username }).from(users).where(eq(users.id, uid)),
		db.select().from(playerStats).where(and(eq(playerStats.userId, uid), eq(playerStats.device, device))),
		db.select({ best: sql`max(${runs.wpm})` }).from(runs).where(and(mine, gte(runs.createdAt, new Date(Date.now() - WEEK_MS)))),
		db.select({ wpm: runs.wpm, accuracy: runs.accuracy }).from(runs).where(mine).orderBy(desc(runs.createdAt)).limit(10),
	]);
	if (!user) return c.json({ error: 'User not found' }, 404);
	const average = (of) => (recent.length ? recent.reduce((sum, run) => sum + run[of], 0) / recent.length : null);
	return c.json({
		username: user.username,
		rating: stats?.rating ?? DEFAULT_RATING,
		races: stats?.races ?? 0,
		wins: stats?.wins ?? 0,
		best: stats?.bestWpm || null,
		weekBest: week.best,
		speed: average('wpm'),
		accuracy: average('accuracy'),
		standing: await reading,
	});
});

/** How it has been going: your last races on this device, oldest first. Every race has a speed, only ranked ones a rating. */
meRouter.get('/history', async (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	const { uid } = c.get('auth');
	const db = drizzle(c.env.DB);
	const [speeds, ratings] = await db.batch([
		db
			.select({ at: runs.createdAt, value: runs.wpm })
			.from(runs)
			.where(and(eq(runs.userId, uid), eq(runs.device, device)))
			.orderBy(desc(runs.createdAt))
			.limit(HISTORY),
		db
			.select({ at: rankedGameLogs.createdAt, value: rankedGameLogs.ratingAfter })
			.from(rankedGameLogs)
			.where(and(eq(rankedGameLogs.userId, uid), eq(rankedGameLogs.device, device)))
			.orderBy(desc(rankedGameLogs.createdAt))
			.limit(HISTORY),
	]);
	return c.json({ speeds: speeds.reverse(), ratings: ratings.reverse() });
});

/** A new name. It is the only thing about you that others see. */
meRouter.patch('/', async (c) => {
	const username = normalizeUsername((await c.req.json().catch(() => ({}))).username);
	if (!username) return c.json({ error: 'Use 3 to 24 letters, numbers, dots or dashes' }, 400);
	const { uid } = c.get('auth');
	const db = drizzle(c.env.DB);
	const taken = async () => (await db.select({ id: users.id }).from(users).where(and(sql`lower(${users.username}) = ${username}`, ne(users.id, uid)))).length > 0;
	if (await taken()) return c.json({ error: 'That username is taken' }, 409);
	try {
		const [user] = await db.update(users).set({ username }).where(eq(users.id, uid)).returning({ username: users.username });
		return user ? c.json(user) : c.json({ error: 'User not found' }, 404);
	} catch (error) {
		// two people can want the same name at the same moment
		if (await taken()) return c.json({ error: 'That username is taken' }, 409);
		throw error;
	}
});

export default meRouter;
