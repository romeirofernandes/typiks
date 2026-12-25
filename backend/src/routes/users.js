import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono';
import { users } from '../db/schema.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { normalizeUsername } from '../services/validation.js';
import { placeholderEmail, randomUsername } from '../utils/names.js';

const usersRouter = new Hono();
const who = { id: users.id, username: users.username };

/**
 * Your player, made the first time you come in. Without a name you asked for you get a made-up one: never your real
 * name or anything from your email address, because everyone can see it.
 */
usersRouter.post('/', requireFirebaseAuth(), async (c) => {
	const db = drizzle(c.env.DB);
	const { uid } = c.get('auth');
	const { username } = await c.req.json().catch(() => ({}));
	const wanted = username === undefined ? null : normalizeUsername(username);
	if (username !== undefined && !wanted) return c.json({ error: 'Use 3 to 24 letters, numbers, dots or dashes' }, 400);

	for (let tries = 0; tries < 5; tries++) {
		const [mine] = await db.select(who).from(users).where(eq(users.id, uid));
		if (mine) return c.json({ user: mine });
		const [made] = await db
			.insert(users)
			.values({ id: uid, username: wanted ?? randomUsername(), email: placeholderEmail(uid), createdAt: new Date() })
			.onConflictDoNothing()
			.returning(who);
		if (made) return c.json({ user: made }, 201);
		// either the name is taken or another tab got here first; only the second one is fine with a name you chose
		if (wanted) {
			const [other] = await db.select(who).from(users).where(eq(users.id, uid));
			return other ? c.json({ user: other }) : c.json({ error: 'That username is taken' }, 409);
		}
	}
	return c.json({ error: 'We could not make your player. Try again.' }, 503);
});

export default usersRouter;
