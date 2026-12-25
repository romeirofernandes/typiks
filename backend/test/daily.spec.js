import { env } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dailyRaces, dailyRuns, users } from '../src/db/schema.js';
import { dailyBoard, finishDaily, startDaily, streakOf } from '../src/services/daily.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const NOON = Date.parse('2026-03-10T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const keys = (count) => Array.from({ length: count }, (_, i) => i * 130 + ((i * 37) % 60));

async function race(userId, count, { now = NOON, device = 'keys', list = keys(count) } = {}) {
	const { day } = await startDaily(db, { userId, device, now });
	return finishDaily(db, { userId, device, day, keys: list, misses: 0, now: now + 16_000 });
}

beforeAll(ensureSchema);
beforeEach(async () => {
	for (const table of [dailyRuns, dailyRaces, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob', 'cat'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() })));
});

describe('the daily race', () => {
	it('has the same words for everyone, also when two people open the day together', async () => {
		const [a, b] = await Promise.all(['ann', 'bob'].map((userId) => startDaily(db, { userId, device: 'keys', now: NOON })));
		expect(a.seed).toBe(b.seed);
	});

	it('gives the first start back after a reload, not a new clock', async () => {
		const first = await startDaily(db, { userId: 'ann', device: 'keys', now: NOON });
		const second = await startDaily(db, { userId: 'ann', device: 'keys', now: NOON + 5000 });
		expect(second).toEqual(first);
	});

	it('counts one try', async () => {
		expect(await race('ann', 80)).toBe('saved');
		expect(await race('ann', 100)).toBe('done');
		expect((await dailyBoard(db, { userId: 'ann', device: 'keys', now: NOON })).me.letters).toBe(80);
	});

	it('takes a result that comes in a few minutes late, but not an hour', async () => {
		const at = { userId: 'ann', device: 'keys' };
		const { day } = await startDaily(db, { ...at, now: NOON });
		expect(await finishDaily(db, { ...at, day, keys: keys(50), misses: 0, now: NOON + 3_600_000 })).toBe('late');
		expect(await finishDaily(db, { ...at, day, keys: keys(50), misses: 0, now: NOON + 300_000 })).toBe('saved');
	});

	it('does not take a race nobody started, or one longer than the time that passed', async () => {
		expect(await finishDaily(db, { userId: 'ann', device: 'keys', day: '2026-03-10', keys: keys(5), misses: 0, now: NOON })).toBe('late');
		const { day } = await startDaily(db, { userId: 'ann', device: 'keys', now: NOON });
		expect(await finishDaily(db, { userId: 'ann', device: 'keys', day, keys: keys(100), misses: 0, now: NOON + 3000 })).toBe('late');
	});

	it('still counts for the day it was started on when midnight passes', async () => {
		const late = Date.parse('2026-03-10T23:59:55Z');
		expect(await race('ann', 80, { now: late })).toBe('saved');
		expect((await dailyBoard(db, { userId: 'ann', device: 'keys', now: late })).total).toBe(1);
	});

	it('puts more letters first, then whoever got there sooner', async () => {
		await race('ann', 80);
		await race('bob', 90);
		await race('cat', 80, { list: keys(80).map((t) => t + 5) });
		const board = await dailyBoard(db, { userId: 'cat', device: 'keys', now: NOON });
		expect(board.top.map(({ username }) => username)).toEqual(['bob', 'ann', 'cat']);
		expect(board).toMatchObject({ total: 3, me: { place: 3 }, started: true });
	});

	it('keeps phones on their own board', async () => {
		await race('ann', 80, { device: 'thumbs' });
		expect((await dailyBoard(db, { userId: 'ann', device: 'keys', now: NOON })).total).toBe(0);
	});

	it('does not show someone who is still typing', async () => {
		await startDaily(db, { userId: 'ann', device: 'keys', now: NOON });
		expect(await dailyBoard(db, { userId: 'ann', device: 'keys', now: NOON })).toMatchObject({ total: 0, me: null, started: true, streak: 0 });
	});

	it('counts days in a row on any device', async () => {
		await race('ann', 50, { now: NOON - 2 * DAY });
		await race('ann', 50, { now: NOON - DAY, device: 'thumbs' });
		expect((await dailyBoard(db, { userId: 'ann', device: 'keys', now: NOON })).streak).toBe(2);
	});
});

describe('streakOf', () => {
	it('ends at a missed day', () => expect(streakOf(['2026-03-10', '2026-03-09', '2026-03-07'], '2026-03-10')).toBe(2));
	it('is over after a whole day without', () => expect(streakOf(['2026-03-08'], '2026-03-10')).toBe(0));
	it('counts a day once', () => expect(streakOf(['2026-03-10', '2026-03-10'], '2026-03-10')).toBe(1));
	it('goes over the end of a month', () => expect(streakOf(['2026-03-01', '2026-02-28'], '2026-03-01')).toBe(2));
	it('starts at nothing', () => expect(streakOf([], '2026-03-10')).toBe(0));
});
