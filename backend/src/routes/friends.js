import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { users } from '../db/schema.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { answerInvite, answerRequest, areFriends, askToBeFriends, endFriendship, findPeople, friendsOf, inviteToRoom, waitingFor } from '../services/friends.js';
import { personOf, poke } from '../services/presence.js';
import { normalizeRoomCode, normalizeUsername } from '../services/validation.js';

const friendsRouter = new Hono();
friendsRouter.use(requireFirebaseAuth());
friendsRouter.use(async (c, next) => {
	c.set('db', drizzle(c.env.DB));
	c.set('uid', c.get('auth').uid);
	await next();
});

const bodyOf = (c) => c.req.json().catch(() => ({}));
const tell = (c, uid, what) => c.executionCtx.waitUntil(poke(c.env, uid, what));

/** Who your friends are. Whether they are here comes over the presence socket. */
friendsRouter.get('/', async (c) => c.json({ friends: await friendsOf(c.get('db'), c.get('uid')) }));

friendsRouter.get('/waiting', async (c) => c.json(await waitingFor(c.get('db'), c.get('uid'))));

friendsRouter.get('/search', async (c) => {
	const name = (c.req.query('name') ?? '').trim().toLowerCase();
	if (!/^[a-z0-9._-]{2,24}$/.test(name)) return c.json({ people: [] });
	return c.json({ people: await findPeople(c.get('db'), c.get('uid'), name) });
});

const REFUSED = {
	unknown: ['Nobody has that name', 404],
	self: ['That is you', 400],
	already: ['You are already friends', 409],
	waiting: ['You already asked them', 409],
};

friendsRouter.post('/requests', async (c) => {
	const username = normalizeUsername((await bodyOf(c)).username);
	if (!username) return c.json({ error: 'That is not a username' }, 400);
	const { state, id } = await askToBeFriends(c.get('db'), c.get('uid'), username);
	if (REFUSED[state]) return c.json({ error: REFUSED[state][0] }, REFUSED[state][1]);
	tell(c, id, { kind: 'friends' });
	return c.json({ state });
});

friendsRouter.patch('/requests/:id', async (c) => {
	const { accept } = await bodyOf(c);
	if (typeof accept !== 'boolean') return c.json({ error: 'Bad request' }, 400);
	const from = await answerRequest(c.get('db'), c.get('uid'), c.req.param('id'), accept);
	if (!from) return c.json({ error: 'That request is gone' }, 404);
	if (accept) tell(c, from, { kind: 'friends' });
	return c.json({ ok: true });
});

friendsRouter.post('/invites', async (c) => {
	const db = c.get('db');
	const uid = c.get('uid');
	const { friendId, code: rawCode } = await bodyOf(c);
	const code = normalizeRoomCode(rawCode);
	if (!code || typeof friendId !== 'string') return c.json({ error: 'Bad request' }, 400);
	if (!(await areFriends(db, uid, friendId))) return c.json({ error: 'You can only ask friends' }, 403);
	if (!(await personOf(c.env, friendId).isOnline())) return c.json({ error: 'They just left' }, 409);
	const [[me], id] = await Promise.all([db.select({ username: users.username }).from(users).where(eq(users.id, uid)), inviteToRoom(db, uid, friendId, code)]);
	tell(c, friendId, { kind: 'invite', id, username: me.username, code });
	return c.json({ id });
});

friendsRouter.patch('/invites/:id', async (c) => {
	const { accept } = await bodyOf(c);
	if (typeof accept !== 'boolean') return c.json({ error: 'Bad request' }, 400);
	const answered = await answerInvite(c.get('db'), c.get('uid'), c.req.param('id'), accept);
	return answered ? c.json({ ok: true }) : c.json({ error: 'That invite is gone' }, 404);
});

friendsRouter.delete('/:id', async (c) => {
	const id = c.req.param('id');
	if (!(await endFriendship(c.get('db'), c.get('uid'), id))) return c.json({ error: 'You are not friends' }, 404);
	tell(c, id, { kind: 'friends' });
	return c.json({ ok: true });
});

export default friendsRouter;
