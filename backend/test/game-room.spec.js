import { env } from 'cloudflare:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { playerStats, rankedGameLogs, runs, strikes, users } from '../src/db/schema.js';
import { GameRoom } from '../src/durable-objects/GameRoom.js';
import { TIMING } from '../src/durable-objects/RaceRoom.js';
import { runRow } from '../src/services/race-results.js';
import { Browser, humanKeys, memoryStorage, roomState } from './race-harness.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const START = 1_700_000_000_000;

let clock;
let storage;

function openRoom(DB = env.DB, asleep = false) {
	const room = new GameRoom(roomState(storage, asleep), { DB });
	room.now = () => clock;
	room.authenticateAndGetPlayerId = async ({ idToken }) => idToken;
	return room;
}
/** The room went to sleep and something woke it: nothing in memory, the same connections. */
function sleep(...browsers) {
	const room = openRoom(env.DB, true);
	browsers.forEach((browser) => { browser.room = room; });
	return room;
}
/** Let time pass the way it really does: every alarm on the way goes off. */
async function pass(room, ms) {
	const until = clock + ms;
	while (storage.alarm !== null && storage.alarm <= until) {
		clock = Math.max(clock, storage.alarm);
		storage.alarm = null;
		await room.alarm();
	}
	clock = until;
}
async function newRace(DB) {
	const room = openRoom(DB);
	await room.init({ gameId: 'g', device: 'keys', players: [{ id: 'ann', username: 'ann', rating: 800 }, { id: 'bob', username: 'bob', rating: 800 }] });
	const [ann, bob] = [new Browser(room, 'ann'), new Browser(room, 'bob')];
	await ann.connect();
	await bob.connect();
	return { room, ann, bob };
}
const toStart = (room) => pass(room, room.race.startAt - clock);
/** Both stay connected, as their pings show, until 15 s after the start. */
async function toEnd(room, ...browsers) {
	await pass(room, room.race.startAt + 14_990 - clock);
	for (const browser of browsers) await browser.say({ type: 'PING', c: 1 });
	await pass(room, 10);
}

beforeAll(ensureSchema);
beforeEach(async () => {
	clock = START;
	storage = memoryStorage();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	for (const table of [strikes, runs, rankedGameLogs, playerStats, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() })));
});

describe('a race', () => {
	it('starts for both at the same moment with the same words', async () => {
		const { ann, bob } = await newRace();
		const [a, b] = [ann.last('STATE'), bob.last('STATE')];
		expect(a).toMatchObject({ phase: 'countdown', startAt: START + 3500, rival: { username: 'bob', away: false } });
		expect([b.startAt, b.seed]).toEqual([a.startAt, a.seed]);
	});

	it('goes from the first key to the rating', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 14_000);
		await ann.type(humanKeys(60));
		await ann.type(humanKeys(100).slice(60), 60);
		await bob.type(humanKeys(50), 0, 4);
		expect(bob.last('KEYS')).toMatchObject({ from: 60 });
		await toEnd(room, ann, bob);
		await ann.finish(100);
		expect(ann.last('RESULT')).toBeUndefined();
		await bob.finish(50, 4);
		expect(ann.last('RESULT')).toMatchObject({ winner: 'ann', caught: [], keys: 100 });
		expect(bob.last('RESULT').rivalKeys).toHaveLength(100);
		expect(bob.last('RATINGS').ratings.bob).toMatchObject({ before: 800, after: 780 });
	});

	it('ends without DONE when the last message never comes', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await ann.type([100, 260, 390]);
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(ann.last('RESULT').winner).toBe('ann');
	});

	it('is called off when nobody types', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await toEnd(room, ann, bob);
		await pass(room, 5000);
		expect(ann.last('STATE')).toMatchObject({ phase: 'void', reason: 'nobody_typed' });
		expect(await db.select().from(rankedGameLogs)).toHaveLength(0);
	});
});

describe('when a connection breaks', () => {
	it('takes everything again after a refresh, without counting it twice', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await ann.type(humanKeys(30));
		await ann.drop();
		expect(bob.last('PRESENCE')).toMatchObject({ away: true });
		await ann.connect();
		expect(ann.last('STATE').me.keys).toHaveLength(30);
		expect(bob.last('PRESENCE')).toMatchObject({ away: false });
		await ann.type(humanKeys(40)); // from the beginning, with ten new ones
		expect(room.typed('ann').keys).toEqual([...humanKeys(30), ...humanKeys(40).slice(30)]);
		expect(bob.last('KEYS')).toMatchObject({ from: 30, t: humanKeys(40).slice(30) });
	});

	it('asks for keys that got lost on the way', async () => {
		const { room, ann } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await ann.type([500], 7);
		expect(ann.last('RESEND')).toEqual({ type: 'RESEND', from: 0 });
	});

	it('waits a little for someone who drops near the end, and counts what they typed offline', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await bob.type(humanKeys(40));
		await ann.drop();
		await toEnd(room, bob);
		await bob.finish(40);
		await pass(room, 2000);
		expect(bob.last('RESULT')).toBeUndefined();
		await ann.connect();
		await ann.type(humanKeys(90));
		await ann.finish(90);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'ann' });
	});

	it('does not wait forever', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await bob.type(humanKeys(40));
		await ann.drop();
		await toEnd(room, bob);
		await pass(room, TIMING.away);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'bob' });
	});

	it('also waits for someone who went silent without closing', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await ann.type(humanKeys(50));
		await toEnd(room, bob);
		await pass(room, TIMING.lastKeys + 10);
		expect(bob.last('RESULT')).toBeUndefined();
	});

	it('holds the start for someone who dropped in the countdown, then counts down again', async () => {
		const { room, ann, bob } = await newRace();
		await bob.drop();
		await toStart(room);
		expect(ann.last('STATE').phase).toBe('waiting');
		await bob.connect();
		expect(ann.last('STATE')).toMatchObject({ phase: 'countdown', startAt: clock + 3500 });
	});

	it('calls it off when they do not come back', async () => {
		const { room, ann, bob } = await newRace();
		await bob.drop();
		await toStart(room);
		await pass(room, TIMING.hold);
		expect(ann.last('STATE')).toMatchObject({ phase: 'void', reason: 'no_show' });
	});

	it('survives a restart of the server in the middle of a race', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 6000);
		await ann.type(humanKeys(40));
		const again = openRoom();
		await again.ready;
		const [ann2, bob2] = [new Browser(again, 'ann'), new Browser(again, 'bob')];
		await ann2.connect();
		await bob2.connect();
		expect(ann2.last('STATE')).toMatchObject({ phase: 'countdown', startAt: START + 3500, me: { keys: [] } });
		await ann2.type(humanKeys(50));
		await toEnd(again, ann2, bob2);
		await pass(again, TIMING.lastKeys);
		expect(bob2.last('RESULT')).toMatchObject({ winner: 'ann' });
		expect(bob).toBeTruthy();
	});

	it('asks for everything again when it slept in the middle, because nobody typed', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 1000);
		await ann.type([100, 260, 390]);
		const again = sleep(ann, bob);
		await again.ready;
		await ann.type([12_000], 3);
		expect(ann.last('RESEND')).toMatchObject({ from: 0 });
		expect(again.isHere('bob')).toBe(true);
	});

	it('gives the race to the newest tab', async () => {
		const { room, ann } = await newRace();
		const second = new Browser(room, 'ann');
		await second.connect();
		expect(ann.closed).toBe('Replaced by newer session');
		await toStart(room);
		await pass(room, 1000);
		await ann.type([100]);
		expect(room.typed('ann').keys).toEqual([]);
	});
});

describe('leaving', () => {
	it('before the start calls the race off', async () => {
		const { ann, bob } = await newRace();
		await ann.say({ type: 'LEAVE' });
		expect(bob.last('STATE')).toMatchObject({ phase: 'void', reason: 'left' });
	});

	it('in the middle loses, even from the front', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 9000);
		await ann.type(humanKeys(80));
		await bob.type(humanKeys(20));
		await ann.say({ type: 'LEAVE' });
		await toEnd(room, bob);
		await bob.finish(20);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'bob', left: true });
	});
});

describe('cheating', () => {
	it('does not take keys from the future, and losing that way still costs points', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 1000);
		await ann.type([14_000]);
		await pass(room, 5000);
		await bob.type(humanKeys(30));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'bob', caught: [] });
		expect(bob.last('RATINGS').ratings).toMatchObject({ ann: { after: 780 }, bob: { after: 820 } });
	});

	const caughtTimes = async () => (await db.select().from(strikes)).map(({ userId, reason }) => [userId, reason]);

	it('gives a script the loss and a warning, and the other keeps their points', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 14_000);
		await ann.type(Array.from({ length: 120 }, (_, i) => i * 100));
		await bob.type(humanKeys(30));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'bob', caught: ['ann'] });
		expect(bob.last('RATINGS').ratings).toMatchObject({ ann: { after: 780, runId: null }, bob: { before: 800, after: 800 } });
		expect(ann.last('STANDING').standing).toMatchObject({ strikes: 1, until: null });
		expect(bob.last('STANDING')).toBeUndefined();
		expect(await caughtTimes()).toEqual([['ann', 'script']]);
		await ann.say({ type: 'REMATCH' });
		expect(room.race.rematch).toEqual([]);
	});

	it('still pays whoever typed more than the script', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 14_000);
		await ann.type(Array.from({ length: 70 }, (_, i) => i * 190));
		await bob.type(humanKeys(110));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(bob.last('RATINGS').ratings.bob).toMatchObject({ before: 800, after: 820 });
	});

	it('catches a burst no hands can make', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 3000);
		await ann.type(Array.from({ length: 200 }, (_, i) => i * 10));
		await bob.type(humanKeys(20));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(bob.last('RESULT').caught).toEqual(['ann']);
		expect(await caughtTimes()).toEqual([['ann', 'fast']]);
	});

	it('knows who copied whom when two type the same', async () => {
		const { room, ann, bob } = await newRace();
		await toStart(room);
		const list = humanKeys(100);
		for (let from = 0; from < 100; from += 20) {
			await pass(room, 2600);
			await bob.type(list.slice(from, from + 20), from);
			await ann.type(list.slice(from, from + 20).map((t) => t - 5 + (t < 5 ? 5 : 0)), from);
		}
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'bob', caught: ['ann'] });
	});

	it('catches someone who plays back a race of their own', async () => {
		await db.insert(runs).values(runRow({ userId: 'ann', device: 'keys', kind: 'solo', seed: 1, keys: humanKeys(100), misses: 0 }));
		const { room, ann, bob } = await newRace();
		await toStart(room);
		await pass(room, 14_000);
		await ann.type(humanKeys(100));
		await bob.type(humanKeys(50));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(await caughtTimes()).toEqual([['ann', 'copy']]);
	});

	it('only lets the two of them in', async () => {
		const { room } = await newRace();
		const eve = new Browser(room, 'eve');
		await eve.connect();
		expect(eve.closed).toBe('not_your_race');
	});
});

describe('afterwards', () => {
	async function finished(DB) {
		const all = await newRace(DB);
		await toStart(all.room);
		await pass(all.room, 14_000);
		await all.ann.type(humanKeys(60));
		await toEnd(all.room, all.ann, all.bob);
		await pass(all.room, TIMING.lastKeys);
		return all;
	}

	it('goes again once both want to, with new words', async () => {
		const { room, ann, bob } = await finished();
		const { seed } = ann.last('STATE');
		await ann.say({ type: 'REMATCH' });
		expect(bob.last('REMATCH').ids).toEqual(['ann']);
		await bob.say({ type: 'REMATCH' });
		expect(ann.last('STATE')).toMatchObject({ phase: 'countdown', round: 2, me: { keys: [], rating: 820 } });
		expect(ann.last('STATE').seed).not.toBe(seed);
		await toStart(room);
		await pass(room, 9000);
		await bob.type(humanKeys(60));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(await db.select().from(rankedGameLogs)).toHaveLength(4);
	});

	it('ignores keys of the last race that arrive in the next one', async () => {
		const { room, ann, bob } = await finished();
		const old = room.race.startAt;
		await ann.say({ type: 'REMATCH' });
		await bob.say({ type: 'REMATCH' });
		await toStart(room);
		await ann.say({ type: 'KEYS', at: old, from: 0, t: [1, 2], misses: 0 });
		expect(room.typed('ann')).toMatchObject({ keys: [], refused: 0 });
	});

	it('shows the result at once and saves it later when the database is down', async () => {
		let down = true;
		const DB = new Proxy(env.DB, { get: (target, name) => {
			if (down && name === 'prepare') throw new Error('down');
			const value = target[name];
			return typeof value === 'function' ? value.bind(target) : value;
		} });
		const { room, bob } = await finished(DB);
		expect(bob.last('RESULT')).toMatchObject({ winner: 'ann' });
		expect(bob.last('RATINGS')).toBeUndefined();
		down = false;
		await pass(room, 1100);
		expect(bob.last('RATINGS').ratings.ann.after).toBe(820);
		expect(await db.select().from(rankedGameLogs).where(eq(rankedGameLogs.gameId, 'g-1'))).toHaveLength(2);
	});

	it('keeps a race it could not save past its own end, without hammering the database', async () => {
		let down = true;
		const DB = new Proxy(env.DB, { get: (target, name) => {
			if (down && name === 'prepare') throw new Error('down');
			const value = target[name];
			return typeof value === 'function' ? value.bind(target) : value;
		} });
		const { room } = await finished(DB);
		const alarm = vi.spyOn(room, 'alarm');
		await pass(room, TIMING.rematch + 10 * 60_000);
		expect(alarm.mock.calls.length).toBeLessThan(60);
		expect(storage.data.size).toBeGreaterThan(0);
		down = false;
		await pass(room, 5 * 60_000);
		expect(await db.select().from(rankedGameLogs).where(eq(rankedGameLogs.gameId, 'g-1'))).toHaveLength(2);
		expect(storage.data.size).toBe(0);
	});

	it('starts the rematch when one of them was offline for the second yes', async () => {
		const { room, ann, bob } = await finished();
		await ann.say({ type: 'REMATCH' });
		await ann.drop();
		await bob.say({ type: 'REMATCH' });
		expect(room.race.phase).toBe('finished');
		await ann.connect();
		expect(ann.last('STATE')).toMatchObject({ phase: 'countdown', round: 2 });
		expect(bob.last('STATE')).toMatchObject({ phase: 'countdown', round: 2 });
	});

	it('sleeps while they look at the result, and still does the rematch', async () => {
		const { ann, bob } = await finished();
		sleep(ann, bob);
		await ann.say({ type: 'REMATCH' });
		expect(bob.last('REMATCH').ids).toEqual(['ann']);
		const room = sleep(ann, bob);
		await bob.say({ type: 'REMATCH' });
		expect(ann.last('STATE')).toMatchObject({ phase: 'countdown', round: 2, me: { keys: [] } });
		await toStart(room);
		await pass(room, 9000);
		await bob.type(humanKeys(60));
		await toEnd(room, ann, bob);
		await pass(room, TIMING.lastKeys);
		expect(ann.last('RESULT').winner).toBe('bob');
		expect(await db.select().from(rankedGameLogs)).toHaveLength(4);
	});

	it('tells the other when someone goes, even when that is what wakes it', async () => {
		const { ann, bob } = await finished();
		sleep(ann, bob);
		await ann.drop();
		expect(bob.last('PRESENCE')).toMatchObject({ away: true });
		sleep(ann, bob);
		await bob.say({ type: 'REMATCH' });
		await ann.connect();
		expect(ann.last('STATE')).toMatchObject({ phase: 'finished', rematch: ['bob'] });
	});

	it('knows the newest tab after a sleep', async () => {
		const { room, ann, bob } = await finished();
		const second = new Browser(room, 'ann');
		await second.connect();
		sleep(ann, second, bob);
		await ann.drop();
		expect(bob.last('PRESENCE')).toMatchObject({ away: false });
		await bob.say({ type: 'REMATCH' });
		expect(second.last('REMATCH').ids).toEqual(['bob']);
	});

	it('hangs up on whoever is still there when it closes', async () => {
		const { room, ann } = await finished();
		await pass(room, TIMING.rematch);
		expect(ann.closed).toBe('Over');
		await ann.connect();
		expect(ann.last('ERROR')).toEqual({ type: 'ERROR', error: 'race_over' });
	});

	it('cleans up after itself', async () => {
		const { room, ann, bob } = await finished();
		await pass(room, TIMING.rematch);
		expect(storage.data.size).toBe(0);
		expect([ann, bob]).toHaveLength(2);
	});
});
