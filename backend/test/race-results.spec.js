import { env } from 'cloudflare:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { matchParticipants, matches, playerStats, rankedGameLogs, runs, users } from '../src/db/schema.js';
import { PAIR_LIMIT, newRatings, saveRankedRace } from '../src/services/race-results.js';
import { humanKeys } from './race-harness.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const race = (change = {}) => ({
	id: 'r-1', device: 'keys', seed: 5, startAt: 1_000_000, endAt: 1_015_000,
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
		const [bob] = await db.select().from(rankedGameLogs).where(eq(rankedGameLogs.userId, 'bob'));
		expect(bob).toMatchObject({ gameId: 'r-1', opponentId: 'ann', won: 0, score: 80, opponentScore: 100, ratingBefore: 800, ratingAfter: 780 });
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

	it('counts once when it is saved twice at the same moment', async () => {
		await Promise.allSettled([saveRankedRace(db, race()), saveRankedRace(db, race())]);
		expect(await statsOf('ann')).toMatchObject({ races: 1, rating: 820 });
		expect(await db.select().from(rankedGameLogs)).toHaveLength(2);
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

	it('keeps no record and no recording of a cheat', async () => {
		const cheated = race();
		Object.assign(cheated.players[0], { caught: 'script', result: 'loss' });
		cheated.players[1].result = 'win';
		const saved = await saveRankedRace(db, cheated);
		expect(saved).toEqual({ ann: { before: 800, after: 780, runId: null }, bob: { before: 800, after: 800, runId: 'r-1-1' } });
		expect(await statsOf('ann')).toMatchObject({ rating: 780, races: 1, bestWpm: 0 });
	});

	it('stops counting when the same two race all day', async () => {
		for (let i = 0; i < PAIR_LIMIT; i++) expect((await saveRankedRace(db, race({ id: `d-${i}` }))).ann.often).toBeUndefined();
		const { rating } = await statsOf('ann');
		expect((await saveRankedRace(db, race({ id: 'one-more' }))).ann).toMatchObject({ before: rating, after: rating, often: true });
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

/** What D1 counts, and what the day's allowance is spent on: rows in tables and in every index they are in. */
async function rowsWritten(save) {
	let rows = 0;
	const DB = new Proxy(env.DB, {
		get(target, name) {
			if (name !== 'batch') return typeof target[name] === 'function' ? target[name].bind(target) : target[name];
			return async (statements) => {
				const results = await target.batch(statements);
				for (const { meta } of results) rows += meta.rows_written;
				return results;
			};
		},
	});
	await save(drizzle(DB));
	return rows;
}

describe('the cost of a race', () => {
	it('stays small, or the free day is over early', async () => {
		const save = (id) => rowsWritten((counted) => saveRankedRace(counted, race({ id })));
		expect(await save('one')).toBeLessThanOrEqual(24); // their very first race
		expect(await save('two')).toBeLessThanOrEqual(22);
	});
});
