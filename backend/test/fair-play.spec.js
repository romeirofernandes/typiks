import { env } from 'cloudflare:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { textFor } from '../../shared/race.js';
import { dailyRaces, dailyRuns, matchParticipants, matches, playerStats, rankedGameLogs, runs, strikes, users } from '../src/db/schema.js';
import { isCopy, judge, looksScripted, standingOf, strike } from '../src/services/fair-play.js';
import { saveRankedRace } from '../src/services/race-results.js';
import { humanKeys } from './race-harness.js';
import { ensureSchema } from './schema.js';

vi.mock('../src/middleware/firebaseAuth.js', () => ({
	verifyFirebaseIdToken: async (idToken) => ({ uid: idToken }),
	requireFirebaseAuth: () => async (c, next) => {
		c.set('auth', { uid: c.req.header('authorization').slice(7) });
		return next();
	},
}));
const { default: app } = await import('../src/index.js');

const db = drizzle(env.DB);
const DAY = 24 * 60 * 60 * 1000;
const RACE_MS = 15_000;

/** The same numbers every time, so a test never fails on a bad day. */
function dice(seed) {
	let state = seed;
	return () => {
		state = (state * 48271) % 2147483647;
		return state / 2147483647;
	};
}
const until15s = (gap) => {
	const keys = [];
	for (let at = 300, i = 0; at < RACE_MS; at += gap(i++)) keys.push(Math.round(at));
	return keys;
};
/** Hands: gaps with a long tail, every pair of letters its own, a breath between words and a stumble now and then. `even` is how steady they are. */
function person({ random, wpm, even }) {
	const text = textFor(Math.floor(random() * 1e9), 15);
	const bell = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
	const pairs = {};
	return until15s((i) => {
		const own = (pairs[text.slice(i, i + 2)] ??= Math.exp(bell() * even * 0.6));
		const breath = text[i] === ' ' ? 1.25 : 1;
		const stumble = random() < 0.02 ? 3 : 1;
		return (12_000 / wpm) * own * breath * stumble * Math.exp(bell() * even * 0.8);
	});
}

describe('looksScripted', () => {
	it('leaves people alone, slow and fast, sloppy and steady', () => {
		const random = dice(7);
		let wrong = 0;
		for (let i = 0; i < 10_000; i++) if (looksScripted(person({ random, wpm: 50 + random() * 150, even: 0.25 + random() * 0.4 }))) wrong += 1;
		expect(wrong).toBeLessThanOrEqual(5);
	});

	it.each([
		['the same wait every time', () => 90],
		['a wait that shakes a little', (random) => 80 + random() * 20],
		['a random wait', (random) => 50 + random() * 100],
		['a wait around an average', (random) => 100 + ((random() + random() + random() + random() - 2) * 35)],
		['a very random wait', (random) => 10 + random() * 180],
	])('catches a script with %s', (_, wait) => {
		const random = dice(11);
		let caught = 0;
		for (let i = 0; i < 500; i++) if (looksScripted(until15s(() => wait(random)))) caught += 1;
		expect(caught / 500).toBeGreaterThan(0.8);
	});
});

describe('judge', () => {
	it('knows a race that is played back, also when it starts a little later', () => {
		const keys = humanKeys(100);
		expect(isCopy(keys, keys.map((t) => t + 240))).toBe(true);
		expect(isCopy(keys, humanKeys(101))).toBe(false);
		expect(judge(keys, { device: 'keys', seconds: 15, known: [humanKeys(90), keys] })).toBe('copy');
		expect(judge(keys, { device: 'keys', seconds: 15 })).toBeNull();
	});

	it('knows how fast a person can be, and that thumbs are slower', () => {
		expect(judge(humanKeys(290, 50), { device: 'keys', seconds: 15 })).toBeNull(); // 232 wpm
		expect(judge(humanKeys(290, 50), { device: 'thumbs', seconds: 15 })).toBe('fast');
		expect(judge(humanKeys(420, 34), { device: 'keys', seconds: 15 })).toBe('fast');
	});
});

describe('standingOf', () => {
	it('goes from a warning to a week to for good', () => {
		expect(standingOf([], 0)).toBeNull();
		expect(standingOf([0], 5)).toMatchObject({ strikes: 1, until: null });
		expect(standingOf([0, 1], 5)).toMatchObject({ strikes: 2, until: null });
		expect(standingOf([0, 1, 2], 5)).toMatchObject({ strikes: 3, until: 2 + 7 * DAY, forever: false });
		expect(standingOf([0, 1, 2], 8 * DAY)).toMatchObject({ strikes: 3, until: null });
		expect(standingOf([0, 1, 2, 9 * DAY], 500 * DAY)).toMatchObject({ strikes: 4, forever: true });
	});

	it('starts over after ninety clean days', () => {
		expect(standingOf([0, 1], 91 * DAY)).toBeNull();
		expect(standingOf([0, 1, 92 * DAY], 92 * DAY)).toMatchObject({ strikes: 1 });
	});
});

describe('a ban', () => {
	const ctx = { waitUntil() {}, passThroughOnException() {} };
	const call = async (uid, path, body) => {
		const headers = { authorization: `Bearer ${uid}`, 'content-type': 'application/json' };
		const response = await app.request(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }, env, ctx);
		return { status: response.status, data: await response.json() };
	};
	const ratingOf = async (id) => (await db.select().from(playerStats).where(eq(playerStats.userId, id)))[0].rating;
	const caught = (n, id = 'cheat') => strike(db, { id: `s-${n}`, userId: id, device: 'keys', reason: 'script', keys: [1, 2] });

	beforeAll(ensureSchema);
	beforeEach(async () => {
		for (const table of [strikes, runs, rankedGameLogs, matchParticipants, matches, playerStats, dailyRuns, dailyRaces, users]) await db.delete(table);
		await db.insert(users).values(['cheat', 'ann', 'bob'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() })));
	});
	const beats = (id, winner, loser) =>
		saveRankedRace(db, {
			id, device: 'keys', seed: 5, startAt: 1_000_000, endAt: 1_015_000,
			players: [{ id: winner, keys: humanKeys(100, 145), misses: 0, result: 'win' }, { id: loser, keys: humanKeys(80, 180), misses: 0, result: 'loss' }],
		});

	it('gives everyone their points back, once, and leaves other races alone', async () => {
		await beats('1', 'cheat', 'ann');
		await beats('2', 'ann', 'bob');
		const [ann, bob] = [await ratingOf('ann'), await ratingOf('bob')];
		await caught(1);
		await caught(2);
		expect(await ratingOf('ann')).toBe(ann);
		expect(await caught(3)).toMatchObject({ strikes: 3, forever: false });
		expect(await ratingOf('ann')).toBe(ann + 20);
		expect(await ratingOf('bob')).toBe(bob);
		expect(await ratingOf('cheat')).toBe(800);
		await caught(3); // saved again after a hiccup
		expect(await caught(4)).toMatchObject({ forever: true });
		expect(await ratingOf('ann')).toBe(ann + 20);
		expect((await db.select().from(users).where(eq(users.id, 'ann')))[0].rating).toBe(ann + 20);
	});

	it('keeps them off the daily race and says why', async () => {
		for (const n of [1, 2, 3]) await caught(n);
		const { WORDS_VERSION: words } = await import('../../shared/race-words.js');
		expect(await call('cheat', '/api/daily/start', { device: 'keys', words })).toMatchObject({ status: 403, data: { error: 'banned' } });
		expect((await call('ann', '/api/daily/start', { device: 'keys', words })).status).toBe(200);
		expect((await call('cheat', '/api/me?device=keys')).data.standing).toMatchObject({ strikes: 3 });
		expect((await call('ann', '/api/me?device=keys')).data.standing).toBeNull();
	});

	it('does not put a script on the daily board', async () => {
		const { WORDS_VERSION: words } = await import('../../shared/race-words.js');
		const { data: { day } } = await call('ann', '/api/daily/start', { device: 'keys', words });
		await db.update(dailyRuns).set({ startedAt: new Date(Date.now() - 20_000) });
		const finish = () => call('ann', '/api/daily/finish', { device: 'keys', day, misses: 0, keys: Array.from({ length: 120 }, (_, i) => i * 100) });
		expect((await finish()).data).toEqual({ outcome: 'caught' });
		await finish(); // handed in twice is still one warning
		expect((await call('ann', '/api/daily?device=keys')).data).toMatchObject({ total: 0, me: null, standing: { strikes: 1 } });
	});
});
