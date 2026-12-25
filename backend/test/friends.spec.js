import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { friendRequests, friendships, roomInvites, users } from '../src/db/schema.js';
import { personOf } from '../src/services/presence.js';
import { ensureSchema } from './schema.js';

vi.mock('../src/middleware/firebaseAuth.js', () => ({
	verifyFirebaseIdToken: async (idToken) => {
		if (!idToken) throw new Error('no token');
		return { uid: idToken };
	},
	requireFirebaseAuth: () => async (c, next) => {
		c.set('auth', { uid: c.req.header('authorization').slice(7) });
		return next();
	},
}));
const { default: app } = await import('../src/index.js');

const db = drizzle(env.DB);
let jobs = [];
const ctx = { waitUntil: (job) => jobs.push(job), passThroughOnException() {} };
async function call(uid, method, path, body) {
	const response = await app.request(`/api${path}`, { method, headers: { authorization: `Bearer ${uid}` }, body: body && JSON.stringify(body) }, env, ctx);
	await Promise.all(jobs);
	jobs = [];
	return { status: response.status, data: await response.json() };
}
const add = (uid, username) => call(uid, 'POST', '/friends/requests', { username });
const waiting = async (uid) => (await call(uid, 'GET', '/friends/waiting')).data;
const friends = async (uid) => (await call(uid, 'GET', '/friends')).data.friends.map(({ username }) => username);
async function befriend(one, other) {
	await add(one, other);
	const { incoming: [request] } = await waiting(other);
	await call(other, 'PATCH', `/friends/requests/${request.id}`, { accept: true });
}

const open = [];
async function tab(uid) {
	const response = await app.request('/ws/presence', { headers: { upgrade: 'websocket', 'sec-websocket-protocol': `typiks, ${uid}` } }, env, ctx);
	const socket = response.webSocket;
	const inbox = [];
	socket.accept();
	socket.addEventListener('message', ({ data }) => inbox.push(JSON.parse(data)));
	open.push([uid, socket]);
	await vi.waitFor(() => expect(inbox.some(({ type }) => type === 'FRIENDS')).toBe(true));
	return { socket, inbox, last: (type) => inbox.findLast((message) => message.type === type) };
}
const leave = async (uid, { socket }) => {
	socket.close();
	await vi.waitFor(async () => expect(await personOf(env, uid).isOnline()).toBe(false));
};

beforeAll(ensureSchema);
beforeEach(async () => {
	const tabs = open.splice(0);
	for (const [, socket] of tabs) {
		try { socket.close(); } catch { /* closed by the test */ }
	}
	for (const [uid] of tabs) await vi.waitFor(async () => expect(await personOf(env, uid).isOnline()).toBe(false));
	for (const table of [roomInvites, friendRequests, friendships, users]) await db.delete(table);
	await db.insert(users).values(['ann', 'bob', 'Cat', 'annie'].map((name) => ({ id: name.toLowerCase(), username: name, email: `${name}@typiks.test`, createdAt: new Date() })));
});

describe('friends', () => {
	it('ask, answer, and part again', async () => {
		expect((await add('ann', 'CAT')).data).toEqual({ state: 'asked' });
		expect((await waiting('ann')).outgoing).toMatchObject([{ username: 'Cat' }]);
		const { incoming } = await waiting('cat');
		expect(incoming).toMatchObject([{ username: 'ann' }]);
		expect((await call('bob', 'PATCH', `/friends/requests/${incoming[0].id}`, { accept: true })).status).toBe(404);
		expect((await call('cat', 'PATCH', `/friends/requests/${incoming[0].id}`, { accept: true })).status).toBe(200);
		expect(await friends('ann')).toEqual(['Cat']);
		expect(await friends('cat')).toEqual(['ann']);
		expect(await waiting('cat')).toEqual({ incoming: [], outgoing: [], invites: [] });
		expect((await call('ann', 'DELETE', '/friends/cat')).status).toBe(200);
		expect(await friends('cat')).toEqual([]);
		expect((await call('ann', 'DELETE', '/friends/cat')).status).toBe(404);
	});

	it('asking someone who asked you makes you friends at once', async () => {
		await add('ann', 'bob');
		expect((await add('bob', 'ann')).data).toEqual({ state: 'friends' });
		expect(await friends('ann')).toEqual(['bob']);
	});

	it('saying no leaves it open to ask again', async () => {
		await add('ann', 'bob');
		const { incoming } = await waiting('bob');
		await call('bob', 'PATCH', `/friends/requests/${incoming[0].id}`, { accept: false });
		expect(await friends('ann')).toEqual([]);
		expect((await add('ann', 'bob')).status).toBe(200);
	});

	it('cannot be asked twice, be yourself, or be nobody', async () => {
		await add('ann', 'bob');
		expect((await add('ann', 'bob')).status).toBe(409);
		expect((await add('ann', 'ann')).status).toBe(400);
		expect((await add('ann', 'nobody')).status).toBe(404);
		await add('bob', 'ann');
		expect((await add('ann', 'bob')).status).toBe(409);
	});

	it('are found by how their name starts, with what they are to you', async () => {
		await add('bob', 'ann');
		const find = async (uid, name) => (await call(uid, 'GET', `/friends/search?name=${name}`)).data.people.map(({ username, relation }) => [username, relation]);
		expect(await find('bob', 'ann')).toEqual([['ann', 'asked'], ['annie', null]]);
		expect(await find('ann', 'BO')).toEqual([['bob', 'asking']]);
		expect(await find('ann', 'ca')).toEqual([['Cat', null]]);
		expect(await find('ann', 'nn')).toEqual([]);
		expect(await find('ann', '%25')).toEqual([]);
	});
});

describe('presence', () => {
	it('refuses a tab without a token', async () => {
		expect((await app.request('/ws/presence', { headers: { upgrade: 'websocket' } }, env, ctx)).status).toBe(401);
	});

	it('tells friends, and only friends, who comes and goes', async () => {
		await befriend('ann', 'bob');
		const cat = await tab('cat');
		const ann = await tab('ann');
		expect(ann.last('FRIENDS').online).toEqual([]);
		const bob = await tab('bob');
		expect(bob.last('FRIENDS').online).toEqual(['ann']);
		await vi.waitFor(() => expect(ann.last('FRIEND')).toEqual({ type: 'FRIEND', id: 'bob', online: true }));
		await leave('bob', bob);
		expect(ann.last('FRIEND').online).toBe(true); // it could be a reload
		await runDurableObjectAlarm(personOf(env, 'bob'));
		await vi.waitFor(() => expect(ann.last('FRIEND').online).toBe(false));
		expect(cat.last('FRIEND')).toBeUndefined();
	});

	it('a reload is not leaving, and one tab of two closing is not either', async () => {
		await befriend('ann', 'bob');
		const ann = await tab('ann');
		const first = await tab('bob');
		await leave('bob', first);
		const second = await tab('bob');
		await tab('bob');
		await runDurableObjectAlarm(personOf(env, 'bob'));
		second.socket.close();
		await runInDurableObject(personOf(env, 'bob'), () => {});
		expect(ann.inbox.filter(({ type, online }) => type === 'FRIEND' && !online)).toEqual([]);
	});

	it('looks again when your friends change', async () => {
		const ann = await tab('ann');
		await tab('bob');
		await befriend('bob', 'ann');
		expect(ann.last('POKE')).toEqual({ type: 'POKE', kind: 'friends' });
		ann.socket.send('WHO');
		await vi.waitFor(() => expect(ann.last('FRIENDS').online).toEqual(['bob']));
	});
});

describe('asking a friend to a room', () => {
	const invite = (uid, friendId) => call(uid, 'POST', '/friends/invites', { friendId, code: 'abc123' });

	it('reaches them where they are, once', async () => {
		await befriend('ann', 'bob');
		expect((await invite('ann', 'cat')).status).toBe(403);
		expect((await invite('ann', 'bob')).status).toBe(409); // not here
		const bob = await tab('bob');
		await invite('ann', 'bob');
		const { data: { id } } = await invite('ann', 'bob');
		await vi.waitFor(() => expect(bob.last('POKE')).toEqual({ type: 'POKE', kind: 'invite', id, username: 'ann', code: 'ABC123' }));
		expect((await waiting('bob')).invites).toEqual([{ id, username: 'ann', code: 'ABC123' }]);
		expect((await call('bob', 'PATCH', `/friends/invites/${id}`, { accept: true })).status).toBe(200);
		expect((await call('bob', 'PATCH', `/friends/invites/${id}`, { accept: true })).status).toBe(404);
		expect((await waiting('bob')).invites).toEqual([]);
	});

	it('is forgotten after an hour', async () => {
		await db.insert(roomInvites).values({ id: 'old', roomCode: 'ABC123', inviterId: 'ann', inviteeId: 'bob', status: 'pending', createdAt: new Date(Date.now() - 61 * 60_000) });
		expect((await waiting('bob')).invites).toEqual([]);
	});
});

describe('your player', () => {
	const arrive = (uid, body) => call(uid, 'POST', '/users', body);

	it('gets a made-up name when you did not choose one, and stays the same', async () => {
		const { status, data } = await arrive('new', {});
		expect(status).toBe(201);
		expect(data.user.username).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d{4}$/);
		expect(await arrive('new', {})).toEqual({ status: 200, data });
		expect(Object.keys(data.user)).toEqual(['id', 'username']);
	});

	it('gets the name you chose when it is free', async () => {
		expect((await arrive('new', { username: 'cat' })).status).toBe(409);
		expect((await arrive('new', { username: 'a b' })).status).toBe(400);
		expect((await arrive('new', { username: 'Dan' })).data.user).toEqual({ id: 'new', username: 'dan' });
	});

	it('two tabs at once make one player', async () => {
		const both = await Promise.all([arrive('new', { username: 'dan' }), arrive('new', { username: 'dan' })]);
		expect(both.map(({ data }) => data.user)).toEqual([{ id: 'new', username: 'dan' }, { id: 'new', username: 'dan' }]);
	});

	it('can be renamed, not to a name someone has', async () => {
		const rename = (username) => call('ann', 'PATCH', '/me', { username });
		expect((await rename('CAT')).status).toBe(409);
		expect((await rename('x')).status).toBe(400);
		expect((await rename('Ann.2')).data).toEqual({ username: 'ann.2' });
		expect((await rename('ann.2')).status).toBe(200);
	});
});
