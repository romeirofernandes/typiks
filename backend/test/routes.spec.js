import { env } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WORDS_VERSION } from '../../shared/race-words.js';
import { dailyRaces, dailyRuns, playerStats, runs, users } from '../src/db/schema.js';
import { ensureSchema } from './schema.js';

vi.mock('../src/middleware/firebaseAuth.js', () => ({
	verifyFirebaseIdToken: async (idToken) => ({ uid: idToken }),
	requireFirebaseAuth: () => async (c, next) => {
		const uid = c.req.header('authorization')?.slice(7);
		if (!uid) return c.json({ error: 'Unauthorized' }, 401);
		c.set('auth', { uid });
		return next();
	},
}));
const { default: app } = await import('../src/index.js');

const db = drizzle(env.DB);
const keys = (count, step = 140) => Array.from({ length: count }, (_, i) => i * step + ((i * 37) % 60));
const ctx = { waitUntil() {}, passThroughOnException() {} };
async function call(uid, path, body) {
	const headers = { ...(uid ? { authorization: `Bearer ${uid}` } : {}), 'content-type': 'application/json' };
	const response = await app.request(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }, env, ctx);
	return { status: response.status, data: await response.json() };
}
const solo = (change = {}) => ({ device: 'keys', seed: 7, words: WORDS_VERSION, keys: keys(100), misses: 3, ...change });

beforeAll(ensureSchema);
beforeEach(async () => {
	for (const table of [runs, dailyRuns, dailyRaces, playerStats, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() })));
});

describe('recordings', () => {
	it('can be raced by anyone with the link, signed in or not', async () => {
		const { status, data } = await call('ann', '/api/runs', solo());
		expect(status).toBe(201);
		const { data: { run } } = await call(null, `/api/runs/${data.id}`);
		expect(run).toMatchObject({ username: 'ann', seed: 7, device: 'keys', wpm: 80 });
		expect(run.keys).toHaveLength(100);
		expect(run).not.toHaveProperty('userId');
	});

	it('become a rival for someone else about as fast, never for yourself or for a phone', async () => {
		await call('ann', '/api/runs', solo());
		const find = async (uid, device, wpm) => (await call(uid, `/api/runs/ghost?device=${device}&wpm=${wpm}&words=${WORDS_VERSION}`)).data.run?.username;
		expect(await find('bob', 'keys', 75)).toBe('ann');
		expect(await find('ann', 'keys', 75)).toBeUndefined();
		expect(await find('bob', 'thumbs', 75)).toBeUndefined();
		expect(await find('bob', 'keys', 20)).toBeUndefined();
	});

	it('are not kept when they are too short, scripted, or typed with old words', async () => {
		for (const change of [{ keys: keys(10) }, { keys: Array.from({ length: 140 }, (_, i) => i * 100) }, { words: WORDS_VERSION - 1 }]) {
			expect((await call('ann', '/api/runs', solo(change))).data).toEqual({ id: null });
		}
	});

	it('are refused when they make no sense', async () => {
		for (const change of [{ keys: [5, 3] }, { keys: 'x' }, { seed: -1 }, { device: 'toaster' }, { misses: 'many' }, { keys: [99_999] }]) {
			expect((await call('ann', '/api/runs', solo(change))).status).toBe(400);
		}
		expect((await call(null, '/api/runs', solo())).status).toBe(401);
	});
});

describe('the daily race over http', () => {
	it('is not started with old words', async () => {
		expect((await call('ann', '/api/daily/start', { device: 'keys', words: WORDS_VERSION - 1 })).status).toBe(409);
		expect((await call('ann', '/api/daily?device=keys')).data.started).toBe(false);
	});

	it('refuses a result typed faster than a person can', async () => {
		const { data: { day } } = await call('ann', '/api/daily/start', { device: 'keys', words: WORDS_VERSION });
		expect((await call('ann', '/api/daily/finish', { device: 'keys', day, keys: keys(100, 0), misses: 0 })).status).toBe(400);
	});
});

describe('the leaderboard', () => {
	it('has one list for each device, and nobody who never raced', async () => {
		const now = new Date();
		await db.insert(playerStats).values([
			{ userId: 'ann', device: 'keys', rating: 900, races: 3, updatedAt: now },
			{ userId: 'bob', device: 'keys', rating: 1000, races: 1, updatedAt: now },
			{ userId: 'bob', device: 'thumbs', rating: 800, races: 0, updatedAt: now },
		]);
		expect((await call(null, '/api/leaderboard?device=keys')).data.players.map(({ username }) => username)).toEqual(['bob', 'ann']);
		expect((await call(null, '/api/leaderboard?device=thumbs')).data.players).toEqual([]);
	});
});
