import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { users } from './db/schema.js';
import usersRouter from './routes/users.js';
import friendsRouter from './routes/friends.js';
import roomsRouter from './routes/rooms.js';
import dailyRouter from './routes/daily.js';
import leaderboardRouter from './routes/leaderboard.js';
import meRouter from './routes/me.js';
import runsRouter from './routes/runs.js';
import { isDevice } from '../../shared/race.js';
import { verifyFirebaseIdToken } from './middleware/firebaseAuth.js';
import { cachedJson } from './services/edge-cache.js';
import { logger } from './services/logger.js';
import { personOf } from './services/presence.js';
import { normalizeRoomCode } from './services/validation.js';

const app = new Hono();

app.use(
	'*',
	cors({
		// Prod site plus any localhost port, so local dev isn't tied to 5173.
		origin: (origin) =>
			origin === 'https://typiks.vercel.app' || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? '')
				? origin
				: null,
		credentials: true,
		allowHeaders: ['Content-Type', 'Authorization'],
		allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
		maxAge: 86400, // or every request is two: browsers ask first whether they may
	})
);

app.get('/', (c) => {
	return c.text('Typiks Backend API');
});

app.onError((error, c) => {
	logger.error('Request failed', { path: c.req.routePath, method: c.req.method, error: error?.message });
	return c.json({ error: 'Something went wrong on our side. Try again.' }, 500);
});

/** How many races there have been, for the front page. It reads every player, so not often. */
app.get('/api/stats', (c) =>
	cachedJson(c, { seconds: 3600, grace: 86400 }, async () => {
		const [{ games }] = await drizzle(c.env.DB).select({ games: sql`coalesce(sum(${users.gamesPlayed}), 0)` }).from(users);
		return { totalGames: Math.round(games / 2) }; // every race counts for both players
	})
);

// API routes
app.route('/api/users', usersRouter);
app.route('/api/friends', friendsRouter);
app.route('/api/rooms', roomsRouter);
app.route('/api/daily', dailyRouter);
app.route('/api/leaderboard', leaderboardRouter);
app.route('/api/me', meRouter);
app.route('/api/runs', runsRouter);

// Live connections. Each one goes straight to the object that runs that race, room, queue or person.
for (const path of ['/ws', '/ws/*']) {
	app.use(path, (c, next) => (c.req.header('upgrade') === 'websocket' ? next() : c.text('Expected websocket', 400)));
}

app.get('/ws', (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Invalid device' }, 400);
	return c.env.MATCHMAKER.get(c.env.MATCHMAKER.idFromName(`queue-${device}`)).fetch(c.req.raw);
});

app.get('/ws/game/:gameId', (c) => {
	const gameId = c.req.param('gameId');
	if (!/^[A-Za-z0-9_-]{1,100}$/.test(gameId)) return c.json({ error: 'Invalid game id' }, 400);
	return c.env.GAME_ROOM.get(c.env.GAME_ROOM.idFromName(`game-${gameId}`)).fetch(c.req.raw);
});

app.get('/ws/room/:roomCode', (c) => {
	const code = normalizeRoomCode(c.req.param('roomCode'));
	if (!code) return c.json({ error: 'Invalid room code' }, 400);
	return c.env.PRIVATE_ROOM.get(c.env.PRIVATE_ROOM.idFromName(`room-${code}`)).fetch(c.req.raw);
});

// A browser can send no headers with a socket, so the sign-in token comes as the second protocol: ["typiks", token].
app.get('/ws/presence', async (c) => {
	const [, token] = (c.req.header('sec-websocket-protocol') ?? '').split(',').map((part) => part.trim());
	let uid;
	try {
		({ uid } = await verifyFirebaseIdToken(token ?? '', { projectId: c.env.FIREBASE_PROJECT_ID }));
	} catch {
		return c.json({ error: 'Unauthorized' }, 401);
	}
	return personOf(c.env, uid).fetch(new Request(`https://typiks/?uid=${encodeURIComponent(uid)}`, c.req.raw));
});

export default app;

export { GameRoom } from './durable-objects/GameRoom.js';
export { MatchmakingRoom } from './durable-objects/MatchmakingRoom.js';
export { PrivateRoom } from './durable-objects/PrivateRoom.js';
export { PresenceHub } from './durable-objects/PresenceHub.js';
