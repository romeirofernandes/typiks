import { env } from 'cloudflare:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { matchParticipants, matches, playerStats, rankedGameLogs, runs, users } from '../src/db/schema.js';
import { newRatings, saveRankedRace } from '../src/services/race-results.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const humanKeys = (count, step = 100) => Array.from({ length: count }, (_, i) => i * step + ((i * 37) % 60));
const race = (change = {}) => ({
	id: 'r-1', device: 'keys', seed: 5, startAt: 1_000_000, endAt: 1_015_000, rated: true,
	players: [
		{ id: 'ann', keys: humanKeys(100, 145), misses: 0, result: 'win', left: false },
		{ id: 'bob', keys: humanKeys(80, 180), misses: 20, result: 'loss', left: false },
	],
	...change,
});
const statsOf = async (id, device = 'keys') => (await db.select().from(playerStats).where(eq(playerStats.userId, id))).find((row) => row.device === device);

beforeAll(ensureSchema);
beforeEach(async () => {
	for (const table of [runs, rankedGameLogs, matchParticipants, matches, playerStats, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() })));
});

describe('saveRankedRace', () => {
	it('writes ratings, totals, history and both recordings', async () => {
		expect(await saveRankedRace(db, race())).toEqual({ ann: { before: 800, after: 820, runId: 'r-1-0' }, bob: { before: 800, after: 780, runId: 'r-1-1' } });
		expect(await statsOf('ann')).toMatchObject({ rating: 820, races: 1, wins: 1, losses: 0, bestWpm: 80 });
		expect(await statsOf('bob')).toMatchObject({ rating: 780, races: 1, wins: 0, losses: 1 });
		const [bob] = await db.select().from(matchParticipants).where(eq(matchParticipants.userId, 'bob'));
		expect(bob).toMatchObject({ result: 'loss', score: 80, opponentScore: 100, accuracy: 80 });
		expect((await db.select().from(runs)).map(({ keys }) => keys.length).sort()).toEqual([100, 80]);
		expect((await db.select().from(users).where(eq(users.id, 'ann')))[0]).toMatchObject({ gamesPlayed: 1, gamesWon: 1, rating: 820 });
	});

	it('does not keep a recording that stops halfway', async () => {
		const stopped = race();
		stopped.players[1].keys = humanKeys(60);
		const saved = await saveRankedRace(db, stopped);
		expect(saved.bob.runId).toBeNull();
		expect((await db.select().from(runs)).map(({ id }) => id)).toEqual([saved.ann.runId]);
	});

	it('counts once however often it is saved', async () => {
		const first = await saveRankedRace(db, race());
		expect(await saveRankedRace(db, race())).toEqual(first);
		expect((await statsOf('ann')).races).toBe(1);
	});

	it('counts both of two races that are saved at the same time', async () => {
		await Promise.all([saveRankedRace(db, race()), saveRankedRace(db, race({ id: 'r-2' }))]);
		expect(await statsOf('ann')).toMatchObject({ races: 2, wins: 2, rating: 840 });
	});

	it('keeps thumbs and keys apart', async () => {
		await saveRankedRace(db, race());
		await saveRankedRace(db, race({ id: 'r-2', device: 'thumbs' }));
		expect((await statsOf('ann', 'keys')).races).toBe(1);
		expect((await statsOf('ann', 'thumbs')).races).toBe(1);
	});

	it('leaves ratings, records and recordings alone when the race is not rated', async () => {
		expect((await saveRankedRace(db, race({ rated: false }))).ann).toEqual({ before: 800, after: 800, runId: null });
		expect(await statsOf('ann')).toMatchObject({ rating: 800, races: 1, bestWpm: 0 });
		expect(await db.select().from(runs)).toHaveLength(0);
	});
});

describe('newRatings', () => {
	it('moves the favourite less for winning than for losing', () => {
		const strong = { rating: 1200, races: 50 };
		const weak = { rating: 900, races: 50 };
		const won = newRatings([{ ...strong, result: 'win' }, { ...weak, result: 'loss' }])[0] - 1200;
		const lost = newRatings([{ ...strong, result: 'loss' }, { ...weak, result: 'win' }])[0] - 1200;
		expect(won).toBeGreaterThan(0);
		expect(-lost).toBeGreaterThan(won);
	});
});
