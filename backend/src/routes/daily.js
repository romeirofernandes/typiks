import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { RANKED_SECONDS, canFollow, isDevice, looksScripted, textFor } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { dailyBoard, finishDaily, startDaily } from '../services/daily.js';

const dailyRouter = new Hono();
dailyRouter.use('*', requireFirebaseAuth());

dailyRouter.get('/', async (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	return c.json(await dailyBoard(drizzle(c.env.DB), { userId: c.get('auth').uid, device }));
});

dailyRouter.post('/start', async (c) => {
	const { device, words } = await c.req.json().catch(() => ({}));
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	// before the clock starts: their one try must not go to the wrong words
	if (words !== WORDS_VERSION) return c.json({ error: 'outdated' }, 409);
	const started = await startDaily(drizzle(c.env.DB), { userId: c.get('auth').uid, device });
	return c.json({ ...started, now: Date.now() });
});

dailyRouter.post('/finish', async (c) => {
	const { device, day, keys, misses } = await c.req.json().catch(() => ({}));
	const fine =
		isDevice(device) &&
		/^\d{4}-\d\d-\d\d$/.test(day) &&
		Number.isInteger(misses) && misses >= 0 && misses < 5000 &&
		canFollow([], keys, { durationMs: RANKED_SECONDS * 1000, letters: textFor(0, RANKED_SECONDS).length * 2 }) &&
		!looksScripted(keys);
	if (!fine) return c.json({ error: 'Bad request' }, 400);
	const outcome = await finishDaily(drizzle(c.env.DB), { userId: c.get('auth').uid, device, day, keys, misses });
	return c.json({ outcome }, outcome === 'late' ? 410 : 200);
});

export default dailyRouter;
