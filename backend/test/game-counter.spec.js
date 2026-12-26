import { SELF, env } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { usageDays, users } from '../src/db/schema.js';
import { countGame } from '../src/services/game-count.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
let made = 0;
const newCounter = () => env.GAME_COUNTER.get(env.GAME_COUNTER.idFromName(`test-${made++}`));

async function open(counter) {
	const { webSocket } = await counter.fetch('https://typiks/', { headers: { upgrade: 'websocket' } });
	const heard = [];
	webSocket.accept();
	webSocket.addEventListener('message', ({ data }) => { heard.push(data); });
	return { webSocket, heard };
}

beforeAll(ensureSchema);
beforeEach(async () => {
	for (const table of [usageDays, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob'].map((id) => ({ id, username: id, email: `${id}@typiks.test`, gamesPlayed: 5, createdAt: new Date() })));
	await db.insert(usageDays).values([
		{ day: '2026-12-25', userId: 'ann', device: 'keys', live: 5, solo: 3, room: 2, daily: 1 },
		{ day: '2026-12-26', userId: 'ann', device: 'keys', solo: 1 },
	]);
});

describe('the number of games on the front page', () => {
	it('starts from what is in the database, with a live race counted once', async () => {
		expect(await newCounter().count()).toBe(5 + 4 + 1);
	});

	it('starts at nothing when there is nothing', async () => {
		for (const table of [usageDays, users]) await db.delete(table);
		expect(await newCounter().count()).toBe(0);
	});

	it('goes up for everyone who is looking', async () => {
		const counter = newCounter();
		const [one, two] = [await open(counter), await open(counter)];
		await counter.add();
		await vi.waitFor(() => {
			expect(one.heard).toEqual(['10', '11']);
			expect(two.heard).toEqual(['10', '11']);
		});
	});

	it('tells them once a second at most, and ends on the right number', async () => {
		const counter = newCounter();
		const { heard } = await open(counter);
		await Promise.all(Array.from({ length: 40 }, () => counter.add()));
		await vi.waitFor(() => expect(heard.at(-1)).toBe('50'), { timeout: 3000 });
		expect(heard.length).toBeLessThanOrEqual(3);
		expect(await counter.count()).toBe(50);
	});

	it('answers a ping, and carries on when a page is gone', async () => {
		const counter = newCounter();
		const [gone, here] = [await open(counter), await open(counter)];
		gone.webSocket.close();
		here.webSocket.send('ping');
		await counter.add();
		await vi.waitFor(() => expect(here.heard).toEqual(expect.arrayContaining(['pong', '11'])));
	});

	it('can be asked for over http, and is only a socket at /ws/games', async () => {
		const before = (await (await SELF.fetch('https://typiks/api/stats')).json()).totalGames;
		expect(before).toBeTypeOf('number');
		expect((await SELF.fetch('https://typiks/ws/games')).status).toBe(400);
		expect((await SELF.fetch('https://typiks/ws/games', { headers: { upgrade: 'websocket' } })).status).toBe(101);
	});

	it('never gets in the way of a race', async () => {
		await expect(countGame({})).resolves.toBeUndefined();
	});
});
