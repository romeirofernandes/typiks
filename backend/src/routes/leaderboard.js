import { and, desc, eq, gt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { isDevice } from '../../../shared/race.js';
import { playerStats, users } from '../db/schema.js';
import { notBanned } from '../services/fair-play.js';
import { cachedJson } from '../services/edge-cache.js';

const leaderboardRouter = new Hono();

/** The hundred best rated people on one kind of keyboard. The same for everyone, so it is only worked out once a minute, and never while someone waits if it was asked for lately. */
leaderboardRouter.get('/', async (c) => {
	const device = c.req.query('device');
	if (!isDevice(device)) return c.json({ error: 'Bad request' }, 400);
	return cachedJson(c, { seconds: 60, grace: 600, variant: device }, async () => ({
		players: await drizzle(c.env.DB)
			.select({ username: users.username, rating: playerStats.rating, races: playerStats.races, wins: playerStats.wins, bestWpm: playerStats.bestWpm })
			.from(playerStats)
			.innerJoin(users, eq(users.id, playerStats.userId))
			.where(and(eq(playerStats.device, device), gt(playerStats.races, 0), notBanned()))
			.orderBy(desc(playerStats.rating), desc(playerStats.bestWpm))
			.limit(100),
	}));
});

export default leaderboardRouter;
