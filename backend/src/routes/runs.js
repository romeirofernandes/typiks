import { and, asc, eq, gte, lte, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { RANKED_SECONDS, canFollow, isDevice, textFor } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { runs, users } from '../db/schema.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { notBanned } from '../services/fair-play.js';
import { countGame } from '../services/game-count.js';
import { runRow, worthKeeping } from '../services/race-results.js';
import { countRace } from '../services/usage.js';

const runsRouter = new Hono();
const requireAuth = requireFirebaseAuth();

/** How far from your own speed a recording may be, tried in this order. */
const NEAR = [6, 15, 30];
const HANDFUL = 20;

/** A real race by someone about as fast as you, for when nobody is online. { run: null } when there is none. */
runsRouter.get('/ghost', requireAuth, async (c) => {
	const device = c.req.query('device');
	const wpm = Number(c.req.query('wpm'));
	const words = Number(c.req.query('words')); // the browser's list can be older than ours for a while after a deploy
	if (!isDevice(device) || !Number.isFinite(wpm) || !Number.isInteger(words)) return c.json({ error: 'Bad request' }, 400);
	const db = drizzle(c.env.DB);
	const between = (from, to) =>
		db
			.select({ id: runs.id })
			.from(runs)
			.where(and(eq(runs.device, device), eq(runs.seconds, RANKED_SECONDS), eq(runs.wordsVersion, words), gte(runs.wpm, from), lte(runs.wpm, to), ne(runs.userId, c.get('auth').uid)))
			.orderBy(asc(runs.wpm))
			.limit(HANDFUL);
	for (const near of NEAR) {
		// a handful from a random speed on. Shuffling all of them would read every recording there is, every time.
		const from = wpm + (Math.random() * 2 - 1) * near;
		let some = await between(from, wpm + near);
		if (!some.length) some = await between(wpm - near, from);
		if (!some.length) continue;
		const { id } = some[Math.floor(Math.random() * some.length)];
		const [run] = await db
			.select({ id: runs.id, seed: runs.seed, keys: runs.keys, wpm: runs.wpm, username: users.username })
			.from(runs)
			.innerJoin(users, eq(users.id, runs.userId))
			.where(and(eq(runs.id, id), notBanned()));
		if (run) return c.json({ run });
	}
	return c.json({ run: null });
});

/** Keep a race against a recording or the computer. It counts for nothing but can be raced by someone else later. */
runsRouter.post('/', requireAuth, async (c) => {
	const { device, seed, words, keys, misses } = await c.req.json().catch(() => ({}));
	const fine =
		isDevice(device) &&
		Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff &&
		Number.isInteger(misses) && misses >= 0 && misses < 5000 &&
		canFollow([], keys, { durationMs: RANKED_SECONDS * 1000, letters: textFor(seed, RANKED_SECONDS).length });
	if (!fine) return c.json({ error: 'Bad request' }, 400);
	const db = drizzle(c.env.DB);
	const { uid: userId } = c.get('auth');
	const counted = countRace(db, { userId, device, kind: 'solo' });
	if (keys.length) c.executionCtx.waitUntil(countGame(c.env));
	if (words !== WORDS_VERSION || !worthKeeping(keys)) {
		if (keys.length) await counted;
		return c.json({ id: null }); // fine to have done, not worth keeping
	}
	const row = runRow({ userId, device, kind: 'solo', seed, keys, misses });
	await db.batch([db.insert(runs).values(row), counted]);
	return c.json({ id: row.id }, 201);
});

/** One recording, for anyone who was sent the link to it. They need no account. */
runsRouter.get('/:id', async (c) => {
	const [run] = await drizzle(c.env.DB)
		.select({ id: runs.id, seed: runs.seed, words: runs.wordsVersion, keys: runs.keys, wpm: runs.wpm, device: runs.device, username: users.username })
		.from(runs)
		.innerJoin(users, eq(users.id, runs.userId))
		.where(eq(runs.id, c.req.param('id')))
		.limit(1);
	if (!run) return c.json({ error: 'Run not found' }, 404);
	c.header('Cache-Control', 'public, max-age=3600');
	return c.json({ run });
});

export default runsRouter;
