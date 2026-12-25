import { logger } from './logger.js';

/** The object that knows whether someone is here. See PresenceHub. */
export const personOf = (env, uid) => env.PRESENCE_HUB.get(env.PRESENCE_HUB.idFromName(`person-${uid}`));

/** Tells someone's open tabs that something happened. When they have none, they will see it next time. */
export async function poke(env, uid, what) {
	try {
		await personOf(env, uid).poke(what);
	} catch (error) {
		logger.warn('Poking someone failed', { error: error?.message });
	}
}
