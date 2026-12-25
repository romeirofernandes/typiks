import { and, count, eq, gte, inArray, sql } from 'drizzle-orm';
import { RANKED_SECONDS, accuracyOf, wpmOf } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { matchParticipants, matches, playerStats, rankedGameLogs, runs, users } from '../db/schema.js';
import { DEFAULT_RATING, GAME_STATUS_FINISHED } from '../config.js';
import { calculateNewRatings } from '../utils/rating.js';
import { looksScripted } from './fair-play.js';
import { generateEntityId } from './ids.js';
import { countRace } from './usage.js';

const RESULT_SCORE = { win: 1, draw: 0.5, loss: 0 };

/** After this many races in a day the same two people stop moving each other's rating, or one could feed the other. */
export const PAIR_LIMIT = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** What both players' ratings become. `players` are [{ rating, races, result, counts }, …]. */
export function newRatings(players) {
	return players.map((player, i) => {
		if (player.counts === false) return player.rating;
		return calculateNewRatings(player.rating, players[1 - i].rating, RESULT_SCORE[player.result], { gamesPlayed: player.races });
	});
}

/** The recording of player number `i`, when it is one worth keeping. The same every time, so saving twice is fine. */
const runIdOf = (race, i) => (!race.players[i].caught && worthKeeping(race.players[i].keys) ? `${race.id}-${i}` : null);

async function savedRatings(db, race) {
	const rows = await db
		.select({ id: matchParticipants.userId, before: matchParticipants.ratingBefore, after: matchParticipants.ratingAfter })
		.from(matchParticipants)
		.where(eq(matchParticipants.matchId, race.id));
	return Object.fromEntries(rows.map(({ id, before, after }) => [id, { before, after, runId: runIdOf(race, race.players.findIndex((player) => player.id === id)) }]));
}

/**
 * Writes a finished ranked race in one transaction and returns { [playerId]: { before, after, runId } }.
 * Safe to call again with the same race: the second time only reads back what the first one wrote.
 *
 * race: { id, device, seed, startAt, endAt, players: [{ id, keys, misses, result, left, caught }, …] }
 * `caught` is what gave a cheat away. They lose; whoever they raced keeps their points, and only wins some for having typed more.
 */
export async function saveRankedRace(db, race) {
	const already = await savedRatings(db, race);
	if (Object.keys(already).length) return already;

	const ids = race.players.map((player) => player.id);
	const rows = await db
		.select()
		.from(playerStats)
		.where(and(inArray(playerStats.userId, ids), eq(playerStats.device, race.device)));
	const players = race.players.map((player) => {
		const row = rows.find(({ userId }) => userId === player.id);
		const letters = player.keys.length;
		return {
			...player,
			letters,
			rating: row?.rating ?? DEFAULT_RATING,
			races: row?.races ?? 0,
			wpm: wpmOf(letters, RANKED_SECONDS * 1000),
			accuracy: accuracyOf(letters, player.misses),
		};
	});
	const now = new Date();
	const [{ today }] = await db
		.select({ today: count() })
		.from(rankedGameLogs)
		.where(and(eq(rankedGameLogs.userId, ids[0]), eq(rankedGameLogs.opponentId, ids[1]), gte(rankedGameLogs.createdAt, new Date(now - DAY_MS))));
	players.forEach((player, i) => {
		const rival = players[1 - i];
		const earned = player.caught || !rival.caught || player.letters > rival.letters;
		player.counts = Boolean(earned) && (today < PAIR_LIMIT || Boolean(player.caught));
	});
	const after = newRatings(players);

	const statements = [
		db.insert(matches).values({
			id: race.id,
			mode: 'ranked',
			modeSeconds: RANKED_SECONDS,
			difficulty: 'standard',
			seed: race.seed,
			status: GAME_STATUS_FINISHED,
			startedAt: new Date(race.startAt),
			endedAt: new Date(race.endAt),
			createdAt: now,
		}),
	];
	players.forEach((player, i) => {
		const rival = players[1 - i];
		const { result, wpm, accuracy } = player;
		const won = result === 'win' ? 1 : 0;
		const lost = result === 'loss' ? 1 : 0;
		const drawn = result === 'draw' ? 1 : 0;
		const change = after[i] - player.rating;
		// a script's speed is nobody's record
		const best = player.caught ? 0 : wpm;
		const scores = { userId: player.id, opponentId: rival.id, score: player.letters, opponentScore: rival.letters, ratingBefore: player.rating, ratingAfter: after[i], wpm, createdAt: now };
		statements.push(
			db.insert(matchParticipants).values({
				...scores,
				matchId: race.id,
				placement: lost ? 2 : 1,
				result,
				progress: player.letters,
				correctChars: player.letters,
				accuracy,
				disconnected: player.left ? 1 : 0,
			}),
			db.insert(rankedGameLogs).values({
				...scores,
				id: generateEntityId('match'),
				gameId: race.id,
				modeSeconds: RANKED_SECONDS,
				won,
				isDraw: drawn,
				device: race.device,
			}),
			// added on, never overwritten: two races ending at once must both count
			db
				.insert(playerStats)
				.values({ userId: player.id, device: race.device, rating: after[i], races: 1, wins: won, losses: lost, draws: drawn, bestWpm: best, updatedAt: now })
				.onConflictDoUpdate({
					target: [playerStats.userId, playerStats.device],
					set: {
						rating: sql`${playerStats.rating} + ${change}`,
						races: sql`${playerStats.races} + 1`,
						wins: sql`${playerStats.wins} + ${won}`,
						losses: sql`${playerStats.losses} + ${lost}`,
						draws: sql`${playerStats.draws} + ${drawn}`,
						bestWpm: sql`max(${playerStats.bestWpm}, ${best})`,
						updatedAt: now,
					},
				}),
			// users keeps the totals over both devices, and the better rating
			db
				.update(users)
				.set({
					gamesPlayed: sql`coalesce(${users.gamesPlayed}, 0) + 1`,
					gamesWon: sql`coalesce(${users.gamesWon}, 0) + ${won}`,
					gamesLost: sql`coalesce(${users.gamesLost}, 0) + ${lost}`,
					rating: sql`(select max(rating) from player_stats where user_id = ${player.id})`,
				})
				.where(eq(users.id, player.id))
		);
		statements.push(countRace(db, { userId: player.id, device: race.device, kind: 'live' }));
		const runId = runIdOf(race, i);
		if (runId) statements.push(db.insert(runs).values(runRow({ ...player, id: runId, userId: player.id, device: race.device, kind: 'ranked', seed: race.seed, now })));
	});
	await db.batch(statements);
	return Object.fromEntries(players.map((player, i) => [player.id, { before: player.rating, after: after[i], runId: runIdOf(race, i), ...(today >= PAIR_LIMIT && !player.caught ? { often: true } : null) }]));
}

/** Whether a recording would be any fun to race: a person, really racing, until the end. */
export function worthKeeping(keys, durationMs = RANKED_SECONDS * 1000) {
	return keys.length >= 20 && keys.at(-1) > durationMs - 3000 && !looksScripted(keys);
}

export function runRow({ id = generateEntityId('run'), userId, device, kind, seconds = RANKED_SECONDS, seed, keys, misses, now = new Date() }) {
	return {
		id,
		userId,
		device,
		kind,
		seconds,
		seed,
		wordsVersion: WORDS_VERSION,
		wpm: wpmOf(keys.length, seconds * 1000),
		accuracy: accuracyOf(keys.length, misses),
		keys,
		createdAt: now,
	};
}
