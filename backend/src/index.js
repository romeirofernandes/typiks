import { Hono } from 'hono';
import { cachedJson } from './services/edge-cache.js';
import { cors } from 'hono/cors';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { users } from './db/schema.js';
import userRouter from './routes/users/index.js';
import roomsRouter from './routes/rooms.js';
import { logger } from './services/logger.js';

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
	})
);

app.get('/', (c) => {
	return c.text('Typiks Backend API');
});

// Get platform stats
app.get('/api/stats', async (c) => {
	try {
		return await cachedJson(c, 300, async () => {
			const [stats] = await drizzle(c.env.DB)
				.select({
					totalGames: sql`sum(${users.gamesPlayed})`.as('total_games'),
					totalUsers: sql`count(*)`.as('total_users'),
				})
				.from(users);
			// Every game bumps games_played for both players, so halve it.
			return {
				totalGames: Math.round(Number(stats?.totalGames || 0) / 2),
				totalUsers: stats?.totalUsers || 0,
			};
		});
	} catch (error) {
		logger.error('Failed to fetch platform stats', { error: error?.message });
		return c.json({ error: 'Failed to fetch stats' }, 500);
	}
});

// API routes
app.route('/api/users', userRouter);
app.route('/api/rooms', roomsRouter);

app.get('/ws', async (c) => {
	const upgradeHeader = c.req.header('upgrade');
	if (upgradeHeader !== 'websocket') {
		return c.text('Expected websocket', 400);
	}

	const id = c.env.MATCHMAKER.idFromName('global-matchmaker');
	const matchmaker = c.env.MATCHMAKER.get(id);

	return matchmaker.fetch(c.req.raw);
});

app.get('/ws/game/:gameId', async (c) => {
	const upgradeHeader = c.req.header('upgrade');
	if (upgradeHeader !== 'websocket') {
		return c.text('Expected websocket', 400);
	}

	const rawGameId = c.req.param('gameId') || '';
	const gameId = rawGameId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
	if (!gameId) {
		return c.json({ error: 'Invalid game id' }, 400);
	}

	const id = c.env.GAME_ROOM.idFromName(`game-${gameId}`);
	const gameRoom = c.env.GAME_ROOM.get(id);

	return gameRoom.fetch(c.req.raw);
});

app.get('/ws/room/:roomCode', async (c) => {
	const upgradeHeader = c.req.header('upgrade');
	if (upgradeHeader !== 'websocket') {
		return c.text('Expected websocket', 400);
	}

	const rawRoomCode = c.req.param('roomCode') || '';
	const roomCode = rawRoomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
	if (roomCode.length !== 6) {
		return c.json({ error: 'Invalid room code' }, 400);
	}

	const id = c.env.PRIVATE_ROOM.idFromName(`room-${roomCode}`);
	const privateRoom = c.env.PRIVATE_ROOM.get(id);

	return privateRoom.fetch(c.req.raw);
});

app.get('/ws/presence', async (c) => {
	const upgradeHeader = c.req.header('upgrade');
	if (upgradeHeader !== 'websocket') {
		return c.text('Expected websocket', 400);
	}

	const id = c.env.PRESENCE_HUB.idFromName('global-presence-hub');
	const presenceHub = c.env.PRESENCE_HUB.get(id);

	return presenceHub.fetch(c.req.raw);
});

export default app;

export { GameRoom } from './durable-objects/GameRoom.js';
export { MatchmakingRoom } from './durable-objects/MatchmakingRoom.js';
export { PrivateRoom } from './durable-objects/PrivateRoom.js';
export { PresenceHub } from './durable-objects/PresenceHub.js';
