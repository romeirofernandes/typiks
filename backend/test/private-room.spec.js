import { env } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchParticipants, matches, users } from '../src/db/schema.js';
import { PrivateRoom, resultOf } from '../src/durable-objects/PrivateRoom.js';
import { TIMING } from '../src/durable-objects/RaceRoom.js';
import { Browser, humanKeys, memoryStorage, roomState } from './race-harness.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const START = 1_700_000_000_000;
const PEOPLE = ['ann', 'bob', 'cat', 'dan', 'eve', 'fay', 'gus', 'hal', 'ivy'];
let clock;
let storage;

function wake(asleep = false) {
	const room = new PrivateRoom(roomState(storage, asleep), { DB: env.DB });
	room.now = () => clock;
	room.authenticateAndGetPlayerId = async ({ idToken }) => idToken;
	return room;
}
async function open(settings = {}) {
	const room = wake();
	await room.create({ code: 'AB12CD', device: 'keys', ownerId: 'ann', seconds: 15, teams: 0, ...settings });
	return room;
}
async function join(room, id, hello = { device: 'keys' }) {
	const browser = new Browser(room, id, hello);
	await browser.connect();
	return browser;
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
async function pass(room, ms) {
	const until = clock + ms;
	while (storage.alarm !== null && storage.alarm <= until) {
		clock = Math.max(clock, storage.alarm);
		storage.alarm = null;
		await room.alarm();
	}
	clock = until;
}
const names = (browser) => browser.last('ROOM').members.map(({ id }) => id);
/** The whole race: { ann: 50 } types fifty letters. */
async function race(room, letters, browsers) {
	await pass(room, room.race.startAt + room.durationMs() - 500 - clock);
	for (const browser of browsers) {
		await browser.type(humanKeys(letters[browser.id]));
		await browser.finish(letters[browser.id]);
	}
}

beforeAll(ensureSchema);
beforeEach(async () => {
	clock = START;
	storage = memoryStorage();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	for (const table of [matchParticipants, matches, users]) await db.delete(table);
	for (const id of PEOPLE) await db.insert(users).values({ id, username: id, email: `${id}@typiks.test`, createdAt: new Date() });
});

describe('coming in', () => {
	it('shows everyone who is there and who decides', async () => {
		const room = await open();
		const bob = await join(room, 'bob');
		expect(bob.last('ROOM').hostId).toBe('bob');
		await join(room, 'ann');
		expect(bob.last('ROOM')).toMatchObject({ hostId: 'ann', me: 'bob', phase: 'open' });
		expect(names(bob)).toEqual(['bob', 'ann']);
	});

	it('says no to a phone, to number nine, and at a room that is not there', async () => {
		const room = await open();
		expect((await join(room, 'ann', { device: 'thumbs' })).closed).toBe('other_device');
		for (const id of PEOPLE.slice(0, 8)) await join(room, id);
		expect((await join(room, 'ivy')).closed).toBe('full');
		storage = memoryStorage();
		expect((await join(wake(), 'ann')).closed).toBe('no_room');
	});

	it('never lets nine in, even when they come at the same moment', async () => {
		const room = await open();
		await Promise.all(PEOPLE.map((id) => join(room, id)));
		expect(room.race.members).toHaveLength(8);
	});

	it('keeps your place for a while when you drop, and the room when everyone does', async () => {
		const room = await open();
		const ann = await join(room, 'ann');
		const bob = await join(room, 'bob');
		bob.drop();
		await settle();
		expect(ann.last('ROOM').members[1]).toMatchObject({ id: 'bob', away: true });
		await bob.connect();
		expect(ann.last('ROOM').members[1]).toMatchObject({ id: 'bob', away: false });
		bob.drop();
		ann.drop();
		await settle();
		await pass(room, 60_000);
		expect(room.race.members).toEqual([]);
		await ann.connect();
		expect(ann.last('ROOM').hostId).toBe('ann');
		ann.drop();
		await settle();
		await pass(room, 11 * 60_000);
		expect(storage.data.size).toBe(0);
	});

	it('tells a visitor with a link what it is', async () => {
		const room = await open();
		await join(room, 'ann');
		expect(room.status()).toEqual({ exists: true, device: 'keys', full: false, host: 'ann', count: 1 });
	});
});

describe('settings', () => {
	it('are for the host only, and only ones that exist', async () => {
		const room = await open();
		const [ann, bob] = [await join(room, 'ann'), await join(room, 'bob')];
		await bob.say({ type: 'SETTINGS', seconds: 60, teams: 0 });
		await ann.say({ type: 'SETTINGS', seconds: 99, teams: 0 });
		await ann.say({ type: 'SETTINGS', seconds: 30, teams: 1 });
		expect(room.race.settings).toEqual({ seconds: 15, teams: 0 });
		await ann.say({ type: 'SETTINGS', seconds: 60, teams: 2 });
		expect(bob.last('ROOM').settings).toEqual({ seconds: 60, teams: 2 });
	});

	it('spreads people over the teams, and nobody is left without one when there are fewer', async () => {
		const room = await open({ teams: 4 });
		const ann = await join(room, 'ann');
		for (const id of ['bob', 'cat', 'dan']) await join(room, id);
		expect(room.race.members.map(({ team }) => team)).toEqual([0, 1, 2, 3]);
		await ann.say({ type: 'SETTINGS', seconds: 15, teams: 2 });
		expect(room.race.members.map(({ team }) => team).sort()).toEqual([0, 0, 1, 1]);
		await ann.say({ type: 'SETTINGS', seconds: 15, teams: 0 });
		expect(room.race.members.map(({ team }) => team)).toEqual([null, null, null, null]);
	});
});

describe('a race', () => {
	it('needs two people, and two teams when there are teams', async () => {
		const room = await open({ teams: 2 });
		const ann = await join(room, 'ann');
		await ann.say({ type: 'START' });
		expect(room.race.phase).toBe('open');
		const bob = await join(room, 'bob');
		await bob.say({ type: 'TEAM', team: 0 });
		await ann.say({ type: 'START' });
		expect(room.race.phase).toBe('open');
		await bob.say({ type: 'TEAM', team: 1 });
		await bob.say({ type: 'START' });
		expect(room.race.phase).toBe('open');
		await ann.say({ type: 'START' });
		expect(bob.last('ROOM')).toMatchObject({ phase: 'countdown', race: { seconds: 15, startAt: clock + 3500 } });
	});

	it('goes to everyone key by key and ends with the order', async () => {
		const room = await open();
		const all = [await join(room, 'ann'), await join(room, 'bob'), await join(room, 'cat')];
		await all[0].say({ type: 'START' });
		await race(room, { ann: 40, bob: 90, cat: 60 }, all);
		expect(all[0].inbox.filter(({ type }) => type === 'KEYS').map(({ id }) => id)).toEqual(['bob', 'cat']);
		const { phase, result } = all[2].last('ROOM');
		expect(phase).toBe('open');
		expect(result.order.map(({ id, letters }) => [id, letters])).toEqual([['bob', 90], ['cat', 60], ['ann', 40]]);
		expect(await db.select().from(matchParticipants)).toHaveLength(3);
		await all[0].say({ type: 'START' });
		expect(all[1].last('ROOM')).toMatchObject({ phase: 'countdown', result: null });
	});

	it('runs on when someone leaves, and whoever left is last', async () => {
		const room = await open();
		const [ann, bob, cat] = [await join(room, 'ann'), await join(room, 'bob'), await join(room, 'cat')];
		await ann.say({ type: 'START' });
		await pass(room, 12_000);
		await ann.type(humanKeys(80));
		await ann.say({ type: 'LEAVE' });
		expect(bob.last('ROOM').hostId).toBe('bob');
		await race(room, { bob: 30, cat: 50 }, [bob, cat]);
		expect(bob.last('ROOM').result.order.map(({ id }) => id)).toEqual(['cat', 'bob', 'ann']);
	});

	it('lets someone who comes in halfway wait for the next one', async () => {
		const room = await open();
		const [ann, bob] = [await join(room, 'ann'), await join(room, 'bob')];
		await ann.say({ type: 'START' });
		await pass(room, 6000);
		const cat = await join(room, 'cat');
		expect(cat.last('ROOM').race.racers.map(({ id }) => id)).toEqual(['ann', 'bob']);
		await race(room, { ann: 40, bob: 50 }, [ann, bob]);
		expect(cat.last('ROOM').result.order).toHaveLength(2);
	});

	it('gives your keys back after a refresh', async () => {
		const room = await open();
		const [ann, bob] = [await join(room, 'ann'), await join(room, 'bob')];
		await ann.say({ type: 'START' });
		await pass(room, 9000);
		await bob.type(humanKeys(30));
		bob.drop();
		await settle();
		await bob.connect();
		expect(bob.last('ROOM').race.racers[1]).toMatchObject({ id: 'bob', keys: humanKeys(30) });
	});

	it('ends without the ones who never come back', async () => {
		const room = await open();
		const [ann, bob] = [await join(room, 'ann'), await join(room, 'bob')];
		await ann.say({ type: 'START' });
		await pass(room, 9000);
		bob.drop();
		await settle();
		await race(room, { ann: 40 }, [ann]);
		await pass(room, 500 + TIMING.away);
		expect(ann.last('ROOM').result.order[0].id).toBe('ann');
	});

	it('sleeps between races, and is the same room when it wakes up', async () => {
		const first = await open();
		const people = [await join(first, 'ann'), await join(first, 'bob'), await join(first, 'cat')];
		const [ann, bob, cat] = people;
		const sleep = () => {
			const room = wake(true);
			people.forEach((browser) => { browser.room = room; });
			return room;
		};
		sleep();
		await cat.drop();
		await settle();
		expect(ann.last('ROOM').members[2]).toMatchObject({ id: 'cat', away: true });
		sleep();
		await bob.say({ type: 'LEAVE' });
		expect(names(ann)).toEqual(['ann', 'cat']);
		const room = sleep();
		expect([room.isHere('ann'), room.isHere('bob')]).toEqual([true, false]);
		await bob.connect();
		await ann.say({ type: 'START' });
		await race(room, { ann: 40, bob: 20 }, [ann, bob]);
		expect(bob.last('ROOM').result.order[0].id).toBe('ann');
	});

	it('carries on after the server restarts', async () => {
		const room = await open();
		await join(room, 'ann').then((ann) => join(room, 'bob').then(() => ann.say({ type: 'START' })));
		const again = wake();
		const [ann, bob] = [await join(again, 'ann'), await join(again, 'bob')];
		expect(ann.last('ROOM')).toMatchObject({ phase: 'countdown', race: { startAt: START + 3500 } });
		await race(again, { ann: 40, bob: 20 }, [ann, bob]);
		expect(bob.last('ROOM').result.order[0].id).toBe('ann');
	});
});

describe('resultOf', () => {
	const typed = (letters) => (id) => ({ keys: humanKeys(letters[id]), misses: 0 });
	it('scores a team by its average, so more people is not more points', () => {
		const racers = [['a', 0], ['b', 0], ['c', 0], ['d', 1]].map(([id, team]) => ({ id, team }));
		expect(resultOf({ racers, left: [], teams: 2 }, typed({ a: 30, b: 30, c: 60, d: 50 })).teams).toEqual([
			{ team: 1, people: 1, letters: 50 },
			{ team: 0, people: 3, letters: 40 },
		]);
	});
});
