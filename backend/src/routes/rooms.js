import { Hono } from 'hono';
import { isDevice, isSeconds } from '../../../shared/race.js';
import { isTeams } from '../durable-objects/PrivateRoom.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { normalizeRoomCode } from '../services/validation.js';

const roomsRouter = new Hono();

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 of them, and none that look alike
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => ALPHABET[byte % 32]).join('');
const roomOf = (env, code) => env.PRIVATE_ROOM.get(env.PRIVATE_ROOM.idFromName(`room-${code}`));

roomsRouter.post('/', requireFirebaseAuth(), async (c) => {
	const { device, seconds = 15, teams = 0 } = await c.req.json().catch(() => ({}));
	if (!isDevice(device) || !isSeconds(seconds) || !isTeams(teams)) return c.json({ error: 'Bad request' }, 400);
	for (let tries = 0; tries < 8; tries++) {
		const code = newCode();
		const response = await roomOf(c.env, code).fetch('https://typiks/create', {
			method: 'POST',
			body: JSON.stringify({ code, device, seconds, teams, ownerId: c.get('auth').uid }),
		});
		if (response.ok) return c.json({ code }, 201);
	}
	return c.json({ error: 'Could not open a room' }, 503);
});

/** What is behind a link, for someone who may not have an account yet. */
roomsRouter.get('/:code/status', async (c) => {
	const code = normalizeRoomCode(c.req.param('code'));
	if (!code) return c.json({ exists: false });
	return c.json(await (await roomOf(c.env, code).fetch('https://typiks/status')).json());
});

export default roomsRouter;
