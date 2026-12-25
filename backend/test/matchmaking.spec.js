import { describe, expect, it } from 'vitest';
import { MatchmakingRoom, pairUp, reach } from '../src/durable-objects/MatchmakingRoom.js';

const waiting = (...rows) => rows.map(([id, rating, since]) => ({ id, rating, since }));
const names = (pairs) => pairs.map((pair) => pair.map(({ id }) => id));

describe('pairUp', () => {
	it('picks the closest rating, not the next in line', () => {
		expect(names(pairUp(waiting(['a', 800, 0], ['b', 930, 0], ['c', 810, 0]), 0))).toEqual([['a', 'c']]);
	});
	it('waits before it pairs people far apart, but not long', () => {
		const line = waiting(['a', 800, 0], ['b', 1600, 1000]);
		expect(pairUp(line, 1500)).toEqual([]);
		expect(names(pairUp(line, 4000))).toEqual([['a', 'b']]);
	});
	it('leaves one person waiting', () => expect(pairUp(waiting(['a', 800, 0]), 99_999)).toEqual([]));
	it('only ever gets less picky', () => expect(reach(3000)).toBeGreaterThan(reach(0)));
});

describe('the line', () => {
	function line({ open = async () => new Response('{}') } = {}) {
		const room = new MatchmakingRoom({}, { GAME_ROOM: { idFromName: (name) => name, get: () => ({ fetch: open }) } });
		room.authenticateAndGetPlayerId = async ({ idToken }) => idToken;
		room.playerFor = async (id, device) => (id === 'nobody' ? null : { id, device, username: id, rating: 800, bannedUntil: id === 'cheat' ? Date.now() + 1000 : 0 });
		const join = async (id, device = 'keys') => {
			const listeners = {};
			const inbox = [];
			const socket = { readyState: 1, accept() {}, addEventListener: (name, fn) => { listeners[name] = fn; }, send: (text) => inbox.push(JSON.parse(text)), close() { this.readyState = 3; } };
			room.handleSession(socket);
			const say = (message) => listeners.message({ data: JSON.stringify(message) });
			await say({ type: 'JOIN', idToken: id, device });
			return { inbox, say, types: () => inbox.map(({ type }) => type), drop: () => { socket.readyState = 3; listeners.close(); } };
		};
		return { room, join };
	}

	it('introduces two people to the same race', async () => {
		const { room, join } = line();
		const a = await join('a');
		const b = await join('b');
		expect(a.types()).toEqual(['WAITING', 'MATCH']);
		expect(a.inbox.at(-1).gameId).toBe(b.inbox.at(-1).gameId);
		expect(room.waiting.size).toBe(0);
	});
	it('never matches someone with themselves in a second tab', async () => {
		const { room, join } = line();
		await join('a');
		await join('a');
		expect(room.waiting.size).toBe(1);
	});
	it('forgets people who leave or drop', async () => {
		const { room, join } = line();
		const a = await join('a');
		await a.say({ type: 'LEAVE' });
		expect(a.types()).toEqual(['WAITING', 'LEFT']);
		(await join('b')).drop();
		expect(room.waiting.size).toBe(0);
	});
	it('puts both back when the race could not be opened', async () => {
		const { room, join } = line({ open: async () => new Response('', { status: 500 }) });
		const a = await join('a');
		await join('b');
		clearTimeout(room.timer);
		expect(room.waiting.size).toBe(2);
		expect(a.types()).toEqual(['WAITING']);
	});
	it('turns away people without a profile, who are banned, and devices it does not know', async () => {
		const { join } = line();
		expect((await join('cheat')).inbox).toEqual([{ type: 'ERROR', error: 'banned' }]);
		expect((await join('nobody')).inbox).toEqual([{ type: 'ERROR', error: 'no_profile' }]);
		expect((await join('a', 'toaster')).inbox).toEqual([{ type: 'ERROR', error: 'bad_device' }]);
	});
});
