import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { RANKED_SECONDS, canFollow, isDevice, textFor } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { judge, lastRaces, readStanding, strike } from '../services/fair-play.js';
import { countGame } from '../services/game-count.js';
import { dailyBoard, finishDaily, startDaily } from '../services/daily.js';

const dailyRouter = new Hono();
dailyRouter.use('*', requireFirebaseAuth());

dailyRouter.get('/', async (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	const db = drizzle(c.env.DB);
	const userId = c.get('auth').uid;
	const [board, standing] = await Promise.all([dailyBoard(db, { userId, device }), readStanding(db, userId)]);
	return c.json({ ...board, standing });
});

dailyRouter.post('/start', async (c) => {
	const { device, words } = await c.req.json().catch(() => ({}));
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	// before the clock starts: their one try must not go to the wrong words
	if (words !== WORDS_VERSION) return c.json({ error: 'outdated' }, 409);
	const db = drizzle(c.env.DB);
	const userId = c.get('auth').uid;
	if ((await readStanding(db, userId))?.until) return c.json({ error: 'banned' }, 403);
	const started = await startDaily(db, { userId, device });
	return c.json({ ...started, now: Date.now() });
});

dailyRouter.post('/finish', async (c) => {
	const { device, day, keys, misses } = await c.req.json().catch(() => ({}));
	const fine =
		isDevice(device) &&
		/^\d{4}-\d\d-\d\d$/.test(day) &&
		Number.isInteger(misses) && misses >= 0 && misses < 5000 &&
		canFollow([], keys, { durationMs: RANKED_SECONDS * 1000, letters: textFor(0, RANKED_SECONDS).length * 2 });
	if (!fine) return c.json({ error: 'Bad request' }, 400);
	const db = drizzle(c.env.DB);
	const userId = c.get('auth').uid;
	const reason = judge(keys, { device, seconds: RANKED_SECONDS, known: await lastRaces(db, { userId, device }) });
	const outcome = await finishDaily(db, { userId, device, day, keys, misses, caught: Boolean(reason) });
	if (outcome === 'caught') await strike(db, { id: `daily-${day}-${device}-${userId}`, userId, device, reason, keys });
	if (outcome === 'saved') c.executionCtx.waitUntil(countGame(c.env));
	return c.json({ outcome }, outcome === 'late' ? 410 : 200);
});

export default dailyRouter;
