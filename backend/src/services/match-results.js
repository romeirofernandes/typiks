import { eq } from 'drizzle-orm';
import { RANKED_SECONDS, accuracyOf, wpmOf } from '../../../shared/race.js';
import { GAME_STATUS_FINISHED } from '../config.js';
import { matchParticipants, matches } from '../db/schema.js';
import { countRace } from './usage.js';

function outcomeOf({ order, teams }, racer) {
	if (teams) {
		if (teams.length > 1 && teams[0].letters === teams[1].letters && teams.slice(0, 2).some(({ team }) => team === racer.team)) return 'draw';
		return teams[0].team === racer.team ? 'win' : 'loss';
	}
	return order[0].id === racer.id ? 'win' : 'loss';
}

/**
 * Writes a friends' race: history only, no ratings. Safe to call again with the same race.
 * race: { id, code, device, seconds, seed, startAt, order: [{ id, team, letters, misses, left }, …], teams }
 */
export async function saveRoomRace(db, race) {
	const [already] = await db.select({ id: matches.id }).from(matches).where(eq(matches.id, race.id));
	if (already) return;
	const now = new Date();
	await db.batch([
		db.insert(matches).values({
			id: race.id,
			roomCode: race.code,
			mode: race.teams ? 'coop' : 'ffa',
			modeSeconds: race.seconds ?? RANKED_SECONDS,
			difficulty: 'standard',
			seed: race.seed,
			status: GAME_STATUS_FINISHED,
			startedAt: new Date(race.startAt),
			endedAt: new Date(race.startAt + race.seconds * 1000),
			createdAt: now,
		}),
		// one statement each: eight people in one would be more values than D1 takes
		...race.order.map((racer, i) => db.insert(matchParticipants).values({
			matchId: race.id,
			userId: racer.id,
			placement: i + 1,
			result: outcomeOf(race, racer),
			score: racer.letters,
			progress: racer.letters,
			correctChars: racer.letters,
			wpm: wpmOf(racer.letters, race.seconds * 1000),
			accuracy: accuracyOf(racer.letters, racer.misses),
			disconnected: racer.left ? 1 : 0,
			createdAt: now,
		})),
		...race.order.map(({ id }) => countRace(db, { userId: id, device: race.device, kind: 'room' })),
	]);
}
