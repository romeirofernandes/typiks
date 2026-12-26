import { drizzle } from 'drizzle-orm/d1';
import { COUNTDOWN_MS, RANKED_SECONDS, compareRuns, newSeed } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { isCopy, judge, lastRaces, strike } from '../services/fair-play.js';
import { countGame } from '../services/game-count.js';
import { saveRankedRace } from '../services/race-results.js';
import { COUNTDOWN, RaceRoom, TIMING } from './RaceRoom.js';

const DURATION_MS = RANKED_SECONDS * 1000;

const WAITING = 'waiting';
const FINISHED = 'finished';
const VOID = 'void';

/**
 * One ranked race between two people, and its rematches.
 *
 * In:  REMATCH, and what every RaceRoom takes
 * Out: STATE, PRESENCE {away, left}, RESULT, STANDING (only to who was caught cheating), RATINGS, REMATCH {ids}, and what every RaceRoom sends
 */
export class GameRoom extends RaceRoom {
	async fetch(request) {
		await this.ready;
		if (request.headers.get('upgrade') === 'websocket') return this.openSocket(request);
		if (request.method === 'POST' && new URL(request.url).pathname === '/init') {
			await this.init(await request.json());
			return this.jsonResponse({ ok: true });
		}
		return this.jsonResponse({ error: 'Not found' }, 404);
	}

	/** From the matchmaker: { gameId, device, players: [{ id, username, rating }, …] } */
	async init({ gameId, device, players }) {
		await this.ready;
		if (this.race) return;
		this.race = { gameId, device, players, round: 0, unsaved: [], rematch: [], left: [] };
		this.newRound(this.now() + TIMING.arrive);
		await this.persist();
	}

	newRound(deadline) {
		this.typing.clear();
		Object.assign(this.race, { round: this.race.round + 1, phase: WAITING, deadline, seed: newSeed(), startAt: null, result: null, typed: null, ratings: null, standings: {}, rematch: [] });
	}

	everyone() {
		return this.race.players;
	}

	durationMs() {
		return DURATION_MS;
	}

	dueTimes(race) {
		return [race.deadline];
	}

	rivalOf(playerId) {
		return this.race.players.find(({ id }) => id !== playerId);
	}

	presence(playerId) {
		return { away: !this.isHere(playerId), left: this.race.left.includes(playerId) };
	}

	tellRival(playerId) {
		this.sendTo(this.rivalOf(playerId).id, { type: 'PRESENCE', ...this.presence(playerId) });
	}

	stateFor(playerId) {
		const { race } = this;
		const rival = this.rivalOf(playerId);
		const mine = this.typed(playerId);
		return {
			type: 'STATE',
			now: this.now(),
			round: race.round,
			phase: race.phase,
			device: race.device,
			seed: race.seed,
			wordsVersion: WORDS_VERSION,
			seconds: RANKED_SECONDS,
			startAt: race.startAt,
			me: { ...race.players.find(({ id }) => id === playerId), keys: mine.keys, misses: mine.misses },
			rival: { ...rival, ...this.presence(rival.id), keys: this.typed(rival.id).keys },
			result: race.result,
			ratings: race.ratings,
			standing: race.standings?.[playerId] ?? null,
			rematch: race.rematch,
			reason: race.reason,
		};
	}

	sendState() {
		this.race.players.forEach(({ id }) => this.sendTo(id, this.stateFor(id)));
	}

	async hello(message, ctx) {
		const playerId = await this.letIn(message, ctx, (id) => {
			if (!this.race) return 'race_over';
			return this.race.players.some((player) => player.id === id) ? null : 'not_your_race';
		});
		if (!playerId) return;
		if (this.race.left.includes(playerId)) this.race.left = this.race.left.filter((id) => id !== playerId);

		const everyone = this.race.players.every(({ id }) => this.isHere(id));
		if (this.race.phase === WAITING && everyone) return this.startCountdown();
		// both had said yes, but one of them was just offline
		if (this.race.phase === FINISHED && everyone && this.race.rematch.length === 2) return this.startRematch();
		this.sendTo(playerId, this.stateFor(playerId));
		this.tellRival(playerId);
	}

	async startCountdown() {
		const startAt = this.now() + COUNTDOWN_MS + TIMING.lead;
		Object.assign(this.race, { phase: COUNTDOWN, startAt, deadline: startAt });
		this.past = this.readPast(); // now, so the result does not have to wait for it
		// saved before anyone hears of it: two players must never be racing in a race we forgot
		await this.persist();
		this.sendState();
	}

	handlePlayerDisconnect(playerId) {
		if (this.race) this.tellRival(playerId);
	}

	receive(playerId, { type }) {
		if (type === 'REMATCH') return this.rematch(playerId);
		if (type === 'LEAVE') return this.leave(playerId);
	}

	async leave(playerId) {
		const { race } = this;
		if (!race.left.includes(playerId)) race.left.push(playerId);
		race.rematch = race.rematch.filter((id) => id !== playerId);
		const running = race.phase === COUNTDOWN && this.now() >= race.startAt;
		if (!running && (race.phase === WAITING || race.phase === COUNTDOWN)) return this.callOff('left');
		this.tellRival(playerId);
		await this.persist();
	}

	// ----- the race -----

	/** Moves the race to wherever the clock says it should be. Called by the alarm; harmless at any other time. */
	async advance() {
		const { race } = this;
		if (!race) return;
		const now = this.now();

		if (race.phase === WAITING && now >= race.deadline) return this.callOff('no_show');
		if (race.phase === COUNTDOWN && race.deadline === race.startAt && now >= race.startAt) {
			if (race.players.every(({ id }) => this.isHere(id))) {
				race.deadline = race.startAt + DURATION_MS + TIMING.lastKeys;
			} else {
				// nobody should lose a race they could not start
				this.typing.clear();
				Object.assign(race, { phase: WAITING, startAt: null, deadline: now + TIMING.hold });
				this.sendState();
			}
		} else if (race.phase === COUNTDOWN && now >= race.startAt + DURATION_MS - TIMING.drift) {
			if (this.isOver(race.players, race.startAt + DURATION_MS)) return this.finish();
		} else if ([FINISHED, VOID].includes(race.phase) && now >= race.deadline) {
			if (!race.unsaved.length) return this.forget();
			race.deadline = race.unsaved[0].retryAt;
		}
		await this.persist();
		if (race.unsaved.length) {
			await this.save();
			await this.persist();
		}
	}

	async callOff(reason) {
		Object.assign(this.race, { phase: VOID, reason, deadline: this.now() + TIMING.rematch });
		await this.persist();
		this.sendState();
	}

	/** Everyone's last races: [[keys, …], [keys, …]]. */
	readPast() {
		const { device, players } = this.race;
		const db = drizzle(this.env.DB);
		return Promise.all(players.map(({ id }) => lastRaces(db, { userId: id, device }).catch(() => [])));
	}

	/** What each player did that a person cannot: { [playerId]: reason }. */
	async judge() {
		const { device, players } = this.race;
		const past = await (this.past ?? this.readPast());
		const caught = {};
		players.forEach(({ id }, i) => {
			const { keys, burst, first } = this.typed(id);
			const reason = burst ? 'fast' : judge(keys, { device, seconds: RANKED_SECONDS, known: past[i] });
			// two the same: it is the one who was always behind
			const copied = first < keys.length * 0.05 && isCopy(keys, this.typed(this.rivalOf(id).id).keys);
			if (reason || copied) caught[id] = reason ?? 'copy';
		});
		return caught;
	}

	async finish() {
		const { race } = this;
		if (this.judging) return; // the alarm and the last DONE can both get here
		this.judging = true;
		const caught = await this.judge().finally(() => { this.judging = false; });
		const [a, b] = race.players;
		const [mine, theirs] = [this.typed(a.id), this.typed(b.id)];
		if (!mine.keys.length && !theirs.keys.length) return this.callOff('nobody_typed');

		const [aLeft, bLeft] = [a, b].map(({ id }) => race.left.includes(id));
		const order = aLeft === bLeft ? compareRuns(mine.keys, theirs.keys) : aLeft ? -1 : 1;
		const cheats = Object.keys(caught);
		let winner = order === 0 ? null : order > 0 ? a.id : b.id;
		if (cheats.length) winner = cheats.length === 1 ? this.rivalOf(cheats[0]).id : null;
		const now = this.now();

		race.phase = FINISHED;
		race.result = { winner, caught: cheats };
		race.typed = [...this.typing]; // so the result is still there after a restart
		race.unsaved.push({
			retryAt: now,
			tries: 0,
			round: race.round,
			race: {
				id: `${race.gameId}-${race.round}`,
				device: race.device,
				seed: race.seed,
				startAt: race.startAt,
				endAt: race.startAt + DURATION_MS,
				players: [a, b].map(({ id }) => ({
					id,
					keys: this.typed(id).keys,
					misses: this.typed(id).misses,
					left: race.left.includes(id),
					caught: caught[id],
					result: winner === id ? 'win' : winner === null && !cheats.length ? 'draw' : 'loss',
				})),
			},
		});
		race.deadline = now + TIMING.rematch;
		await this.persist();
		countGame(this.env);
		// the players do not wait for the database
		race.players.forEach(({ id }) => {
			const rival = this.rivalOf(id);
			this.sendTo(id, { type: 'RESULT', at: race.startAt, winner, caught: cheats, keys: this.typed(id).keys.length, rivalKeys: this.typed(rival.id).keys, left: race.left.includes(rival.id) });
		});
		await this.save();
		await this.persist();
	}

	async write(entry) {
		const { race } = this;
		const db = drizzle(this.env.DB);
		const ratings = await saveRankedRace(db, entry.race);
		race.players.forEach((player) => { player.rating = ratings[player.id]?.after ?? player.rating; });
		const current = entry.round === race.round;
		if (current) race.ratings = ratings;
		for (const { id, caught, keys } of entry.race.players) {
			if (!caught) continue;
			const standing = await strike(db, { id: `${entry.race.id}-${id}`, userId: id, device: entry.race.device, reason: caught, keys });
			if (current) race.standings = { ...race.standings, [id]: standing };
			this.sendTo(id, { type: 'STANDING', at: entry.race.startAt, standing });
		}
		this.broadcast({ type: 'RATINGS', at: entry.race.startAt, ratings });
	}

	async rematch(playerId) {
		const { race } = this;
		const rival = this.rivalOf(playerId);
		if (race.phase !== FINISHED || race.result.caught?.length || race.rematch.includes(playerId) || race.left.includes(rival.id)) return;
		race.rematch.push(playerId);
		if (race.rematch.length === 2 && this.isHere(rival.id)) return this.startRematch();
		this.broadcast({ type: 'REMATCH', ids: race.rematch });
		await this.persist();
	}

	startRematch() {
		this.newRound(this.now() + TIMING.arrive);
		return this.startCountdown();
	}
}
