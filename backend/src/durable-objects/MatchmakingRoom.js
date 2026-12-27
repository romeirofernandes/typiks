import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { isDevice } from '../../../shared/race.js';
import { DEFAULT_RATING } from '../config.js';
import { playerStats, users } from '../db/schema.js';
import { generateEntityId } from '../services/ids.js';
import { logger } from '../services/logger.js';
import { WSCoordinator } from './WSCoordinator.js';

const LOOK_AGAIN_MS = 500;

/** How far apart two ratings may be after waiting this long. Fair first, then fast: after 4 seconds, anyone. */
export function reach(waitedMs) {
	return waitedMs >= 4000 ? Infinity : 150 + waitedMs * 0.2;
}

/** The best pairs right now. `waiting` is [{ id, rating, since }, …], longest wait first. */
export function pairUp(waiting, now) {
	const left = [...waiting];
	const pairs = [];
	while (left.length > 1) {
		const one = left.shift();
		let best = -1;
		left.forEach((other, i) => {
			const gap = Math.abs(other.rating - one.rating);
			// whoever waited longest decides for both
			if (gap <= reach(now - one.since) && (best < 0 || gap < Math.abs(left[best].rating - one.rating))) best = i;
		});
		if (best >= 0) pairs.push([one, left.splice(best, 1)[0]]);
	}
	return pairs;
}

/**
 * The line for a ranked race. There is one of these for keyboards and one for thumbs; each only introduces people and
 * hands them to a GameRoom of their own, so it stays small however many are racing.
 *
 * In:  JOIN {idToken, device}, LEAVE
 * Out: WAITING, MATCH {gameId}, LEFT, ERROR {error}
 */
export class MatchmakingRoom extends WSCoordinator {
	constructor(state, env) {
		super(state, env);
		this.waiting = new Map(); // playerId -> { id, username, rating, device, since, sessionId }
		this.timer = null;
	}

	async fetch(request) {
		const [client, server] = Object.values(new WebSocketPair());
		this.handleSession(server, request);
		return new Response(null, { status: 101, webSocket: client });
	}

	async handleMessage(message, ctx) {
		if (message.type === 'JOIN') return this.join(message, ctx);
		if (message.type === 'LEAVE' && ctx.getPlayerId()) {
			// if a match went out just before this, the player gets MATCH and never this answer
			const waited = this.waiting.get(ctx.getPlayerId());
			if (waited?.sessionId !== ctx.sessionId) return;
			this.waiting.delete(waited.id);
			this.sendToPlayer(ctx.sessionId, { type: 'LEFT' });
		}
	}

	async join(message, { sessionId, webSocket, getPlayerId, setPlayerId }) {
		if (getPlayerId()) return;
		const refuse = (error) => {
			this.sendToPlayer(sessionId, { type: 'ERROR', error });
			this.closeSession(sessionId, 1008, error);
		};
		if (!isDevice(message.device)) return refuse('bad_device');
		let playerId;
		try {
			playerId = await this.authenticateAndGetPlayerId(message);
		} catch {
			return refuse('signed_out');
		}
		let player;
		try {
			player = await this.playerFor(playerId, message.device);
		} catch (error) {
			logger.error('Reading a player for the queue failed', { error: error?.message });
			return refuse('try_again');
		}
		if (!player) return refuse('no_profile');
		if (player.bannedUntil > Date.now()) return refuse('banned');
		if (!this.isSocketOpen(webSocket) || !this.claimSession(playerId, sessionId)) return;
		setPlayerId(playerId);
		this.waiting.set(playerId, { ...player, since: Date.now(), sessionId });
		this.sendToPlayer(sessionId, { type: 'WAITING' });
		await this.match();
	}

	async playerFor(id, device) {
		const [row] = await drizzle(this.env.DB)
			.select({ username: users.username, bannedUntil: users.bannedUntil, rating: playerStats.rating })
			.from(users)
			.leftJoin(playerStats, and(eq(playerStats.userId, users.id), eq(playerStats.device, device)))
			.where(eq(users.id, id))
			.limit(1);
		return row ? { id, device, username: row.username, bannedUntil: row.bannedUntil?.getTime() ?? 0, rating: row.rating ?? DEFAULT_RATING } : null;
	}

	handlePlayerDisconnect(playerId) {
		this.waiting.delete(playerId);
	}

	async match() {
		clearTimeout(this.timer);
		this.timer = null;
		for (const [id, { sessionId }] of this.waiting) {
			if (!this.isSocketOpen(this.getSocket(sessionId))) this.waiting.delete(id);
		}
		const pairs = pairUp(this.waiting.values(), Date.now());
		// out of the line before anything slow happens, so nobody can be matched twice
		pairs.flat().forEach(({ id }) => this.waiting.delete(id));
		if (this.waiting.size > 1) this.timer = setTimeout(() => this.match(), LOOK_AGAIN_MS);
		await Promise.all(pairs.map((pair) => this.open(pair)));
	}

	async open(pair) {
		const gameId = generateEntityId('race');
		const init = { gameId, device: pair[0].device, players: pair.map(({ id, username, rating }) => ({ id, username, rating })) };
		try {
			const room = this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(`game-${gameId}`));
			const response = await room.fetch('https://typiks/init', { method: 'POST', body: JSON.stringify(init) });
			await response.text(); // an answer nobody reads keeps that room awake
			if (!response.ok) throw new Error(`status ${response.status}`);
		} catch (error) {
			logger.error('Opening a race failed', { error: error?.message });
			// back where they were in the line, unless they are gone or have joined again
			pair.forEach((player) => {
				if (this.playerToSession.get(player.id) === player.sessionId) this.waiting.set(player.id, player);
			});
			this.timer ??= setTimeout(() => this.match(), LOOK_AGAIN_MS);
			return;
		}
		pair.forEach(({ sessionId }) => this.sendToPlayer(sessionId, { type: 'MATCH', gameId }));
	}
}
