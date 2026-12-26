import { logger } from './logger.js';

/** The one object that knows how many games there have been. See GameCounter. */
export const gameCounter = (env) => env.GAME_COUNTER.get(env.GAME_COUNTER.idFromName('games'));

/** A game was finished. Never fails: no race should go wrong over a number on the front page. */
export async function countGame(env) {
	try {
		await gameCounter(env).add();
	} catch (error) {
		logger.warn('Counting a game failed', { error: error?.message });
	}
}
