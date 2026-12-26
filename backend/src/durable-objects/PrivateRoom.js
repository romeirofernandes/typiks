import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { COUNTDOWN_MS, MAX_TEAMS, ROOM_SIZE, compareRuns, isSeconds, newSeed } from '../../../shared/race.js';
import { WORDS_VERSION } from '../../../shared/race-words.js';
import { users } from '../db/schema.js';
import { countGame } from '../services/game-count.js';
import { saveRoomRace } from '../services/match-results.js';
import { COUNTDOWN, RaceRoom, TIMING } from './RaceRoom.js';

const OPEN = 'open'; // between races
const AWAY_MS = 30_000; // then your place in the room is free again
const EMPTY_MS = 10 * 60_000; // long enough to send someone the link from another app and come back

/**
 * A room for friends: up to eight people, everyone for themselves or in teams, as many races as they like. Whoever made
 * it decides; while they are away, whoever came first.
 *
 * In:  SETTINGS {seconds, teams}, TEAM {team}, START, and what every RaceRoom takes (HELLO also says which device)
 * Out: ROOM, whenever anything about the room changes, and what every RaceRoom sends
 */
export class PrivateRoom extends RaceRoom {
	async fetch(request) {
		await this.ready;
		if (request.headers.get('upgrade') === 'websocket') return this.openSocket(request);
		const { pathname } = new URL(request.url);
		if (pathname === '/create') {
			if (this.race) return this.jsonResponse({ error: 'Taken' }, 409);
			await this.create(await request.json());
			return this.jsonResponse({ ok: true });
		}
		if (pathname === '/status') return this.jsonResponse(this.status());
		return this.jsonResponse({ error: 'Not found' }, 404);
	}

	async create({ code, device, ownerId, seconds, teams }) {
		await this.ready;
		this.race = {
			code,
			device,
			ownerId,
			settings: { seconds, teams },
			members: [], // { id, username, team, awaySince }
			phase: OPEN,
			round: 0,
			racers: [], // the members who are in the race that is on
			left: [],
			startAt: null,
			result: null,
			unsaved: [],
			deadline: this.now() + EMPTY_MS,
		};
		await this.persist();
	}

	/** For someone holding a link who may not even have an account yet. */
	status() {
		if (!this.race) return { exists: false };
		const { device, members } = this.race;
		return { exists: true, device, full: members.length >= ROOM_SIZE, host: this.host()?.username ?? null, count: members.length };
	}

	everyone() {
		return this.race.members;
	}

	durationMs() {
		return this.race.seconds * 1000;
	}

	dueTimes({ deadline, members, phase }) {
		const goodbyes = phase === OPEN ? members.filter(({ awaySince }) => awaySince).map(({ awaySince }) => awaySince + AWAY_MS) : [];
		return [deadline, ...goodbyes];
	}

	member(playerId) {
		return this.race.members.find(({ id }) => id === playerId);
	}

	host() {
		const { members, ownerId } = this.race;
		return this.member(ownerId) ?? members.find(({ awaySince }) => !awaySince) ?? members[0];
	}

	sendRoom() {
		const { race } = this;
		const room = {
			type: 'ROOM',
			now: this.now(),
			wordsVersion: WORDS_VERSION,
			code: race.code,
			hostId: this.host()?.id ?? null,
			settings: race.settings,
			phase: race.phase,
			members: race.members.map(({ id, username, team, awaySince }) => ({ id, username, team, away: Boolean(awaySince) })),
			race: race.phase === COUNTDOWN ? {
				seed: race.seed,
				seconds: race.seconds,
				startAt: race.startAt,
				racers: race.racers.map((racer) => ({ ...racer, left: race.left.includes(racer.id), keys: this.typed(racer.id).keys, misses: this.typed(racer.id).misses })),
			} : null,
			result: race.result,
		};
		race.members.forEach(({ id }) => this.sendTo(id, { ...room, me: id }));
	}

	/** Every change ends here: remember it, then tell everyone. */
	async changed() {
		await this.persist();
		this.sendRoom();
	}

	// ----- people -----

	async hello(message, ctx) {
		let username;
		const playerId = await this.letIn(message, ctx, async (id) => {
			if (!this.race) return 'no_room';
			if (message.device !== this.race.device) return 'other_device';
			if (this.member(id)) return null;
			username = await this.nameOf(id);
			if (!username) return 'no_profile';
			// asked after the name came back: someone else may have taken the last place meanwhile
			return this.race.members.length >= ROOM_SIZE && !this.member(id) ? 'full' : null;
		});
		if (!playerId) return;
		const known = this.member(playerId);
		if (known) known.awaySince = null;
		else this.race.members.push({ id: playerId, username, team: this.smallestTeam(), awaySince: null });
		this.race.left = this.race.left.filter((id) => id !== playerId);
		if (this.race.phase === OPEN) this.race.deadline = null;
		await this.changed();
	}

	async nameOf(id) {
		const [user] = await drizzle(this.env.DB).select({ username: users.username }).from(users).where(eq(users.id, id));
		return user?.username;
	}

	handlePlayerDisconnect(playerId) {
		const member = this.race && this.member(playerId);
		if (!member) return;
		member.awaySince = this.now();
		this.changed();
	}

	remove(playerId) {
		const { race } = this;
		race.members = race.members.filter(({ id }) => id !== playerId);
		if (race.phase === COUNTDOWN && race.racers.some(({ id }) => id === playerId)) race.left.push(playerId);
		if (!race.members.length && race.phase === OPEN) race.deadline = this.now() + EMPTY_MS;
	}

	smallestTeam() {
		const { members, settings } = this.race;
		const sizes = Array.from({ length: settings.teams }, (_, team) => members.filter((member) => member.team === team).length);
		return sizes.length ? sizes.indexOf(Math.min(...sizes)) : null;
	}

	// ----- what they ask for -----

	async receive(playerId, message) {
		const { race } = this;
		const member = this.member(playerId);
		if (!member) return;
		if (message.type === 'LEAVE') {
			this.remove(playerId);
			this.closeSession(this.playerToSession.get(playerId), 1000, 'left');
			this.playerToSession.delete(playerId);
			return this.changed();
		}
		if (race.phase !== OPEN) return;
		if (message.type === 'TEAM' && Number.isInteger(message.team) && message.team >= 0 && message.team < race.settings.teams) {
			member.team = message.team;
			return this.changed();
		}
		if (this.host().id !== playerId) return;
		if (message.type === 'SETTINGS') return this.setSettings(message);
		if (message.type === 'START') return this.start();
	}

	setSettings({ seconds, teams }) {
		if (!isSeconds(seconds) || !isTeams(teams)) return;
		const { race } = this;
		const before = race.settings.teams;
		race.settings = { seconds, teams };
		if (teams !== before) {
			// whoever still has a team keeps it, the rest fill up the smallest ones
			const homeless = race.members.filter(({ team }) => team === null || team >= teams);
			homeless.forEach((member) => { member.team = null; });
			homeless.forEach((member) => { member.team = this.smallestTeam(); });
		}
		return this.changed();
	}

	async start() {
		const { race } = this;
		const racers = race.members.filter(({ id }) => this.isHere(id)).map(({ id, username, team }) => ({ id, username, team }));
		const { seconds, teams } = race.settings;
		if (racers.length < 2 || (teams && new Set(racers.map(({ team }) => team)).size < 2)) return;
		this.typing.clear();
		const startAt = this.now() + COUNTDOWN_MS + TIMING.lead;
		Object.assign(race, { phase: COUNTDOWN, round: race.round + 1, seconds, teams, racers, left: [], seed: newSeed(), startAt, result: null, deadline: startAt + seconds * 1000 + TIMING.lastKeys });
		await this.changed();
	}

	// ----- the clock -----

	async advance() {
		const { race } = this;
		if (!race) return;
		const now = this.now();
		if (race.phase === COUNTDOWN) {
			const end = race.startAt + this.durationMs();
			if (now >= end - TIMING.drift && this.isOver(race.racers, end)) return this.finish();
		} else {
			const gone = race.members.filter(({ awaySince }) => awaySince && now >= awaySince + AWAY_MS);
			gone.forEach(({ id }) => this.remove(id));
			if (gone.length) await this.changed();
			if (!race.members.length && now >= race.deadline) {
				if (!race.unsaved.length) return this.forget();
				race.deadline = race.unsaved[0].retryAt;
			}
		}
		await this.persist();
		if (race.unsaved.length) {
			await this.save();
			await this.persist();
		}
	}

	async finish() {
		const { race } = this;
		const result = resultOf(race, (id) => this.typed(id));
		race.phase = OPEN;
		race.deadline = race.members.length ? null : this.now() + EMPTY_MS;
		race.result = { at: race.startAt, seconds: race.seconds, ...result };
		const typed = result.order.some(({ letters }) => letters);
		if (typed) {
			race.unsaved.push({
				retryAt: this.now(),
				tries: 0,
				race: { id: `${race.code}-${race.startAt}`, code: race.code, device: race.device, seconds: race.seconds, seed: race.seed, startAt: race.startAt, ...result },
			});
		}
		await this.changed();
		if (typed) countGame(this.env);
		await this.save();
		await this.persist();
	}

	write(entry) {
		return saveRoomRace(drizzle(this.env.DB), entry.race);
	}
}

export const isTeams = (value) => value === 0 || (Number.isInteger(value) && value >= 2 && value <= MAX_TEAMS);

/**
 * Who beat whom. `order` is everyone, best first; whoever left is last. With teams, a team's score is what its people
 * typed on average, so three against two is still fair.
 */
export function resultOf({ racers, left, teams }, typed) {
	const order = [...racers]
		.sort((a, b) => left.includes(a.id) - left.includes(b.id) || compareRuns(typed(b.id).keys, typed(a.id).keys))
		.map((racer) => ({ ...racer, letters: typed(racer.id).keys.length, misses: typed(racer.id).misses, left: left.includes(racer.id) }));
	if (!teams) return { order, teams: null };
	const scores = Array.from({ length: teams }, (_, team) => {
		const people = order.filter((racer) => racer.team === team);
		return { team, people: people.length, letters: people.reduce((sum, { letters }) => sum + letters, 0) / (people.length || 1) };
	});
	return { order, teams: scores.filter(({ people }) => people).sort((a, b) => b.letters - a.letters) };
}
