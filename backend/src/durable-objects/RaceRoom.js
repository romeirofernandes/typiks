import { canFollow, isBurst } from '../../../shared/race.js';
import { logger } from '../services/logger.js';
import { GREETING_MS, WSCoordinator } from './WSCoordinator.js';

const STATE_KEY = 'race';

export const TIMING = {
	arrive: 10_000, // for both to show up after they were matched
	lead: 500, // on top of the countdown, for the news of it to travel
	hold: 6000, // for someone who dropped during the countdown
	lastKeys: 900, // after the end, for keys still on their way
	away: 4000, // after the end, for someone who is reconnecting
	silent: 3000, // browsers ping every second; one this quiet has lost its connection without telling us
	drift: 1000, // how far ahead of us a player's clock may seem
	rematch: 10 * 60_000, // then the room is gone
	saveRetry: [1000, 5000, 30_000, 120_000, 600_000],
};

const REFUSALS = 5; // after that we stop asking for the same keys again

export const COUNTDOWN = 'countdown'; // also covers the race itself: from startAt on, it is running

/**
 * What every room where people type against each other has in common: who is here, what they typed, and getting the
 * outcome into the database.
 *
 * What has to survive a restart (who, which words, when) is `race`, and it is in storage. The keys are not: each browser
 * keeps its own and sends everything again when it reconnects, so losing this object in the middle of a race loses
 * nothing. Every deadline is one alarm that calls `advance`, so there are no timers to lose either.
 *
 * Between races it sleeps, since people can look at a result for a long time. The connections stay open meanwhile, and
 * each one carries who it belongs to. Nobody typing means nobody sends PING but "ping", which is answered without waking us.
 *
 * In:  "ping", HELLO {idToken}, KEYS {at, from, t, misses}, DONE {at, count, misses}, LEAVE, PING {c}
 * Out: "pong", KEYS {at, id, from, t}, RESEND {from}, PONG {c, s}, ERROR {error}
 * `at` is the startAt of the race a message is about, so one that arrives late can never land in the next race.
 *
 * A room fills in: everyone(), durationMs(), dueTimes(race), hello(), receive(playerId, message), advance(), write(entry).
 */
export class RaceRoom extends WSCoordinator {
	constructor(state, env) {
		super(state, env);
		this.race = null;
		this.typing = new Map(); // playerId -> { keys, misses, done, burst, refused, first }
		this.heardAt = new Map(); // playerId -> when
		this.saving = null;
		this.greetings = new Map(); // sessionId -> timer, for who has not said HELLO yet
		this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
		this.wake();
		this.ready = this.storage?.get(STATE_KEY).then((race) => {
			this.race = race ?? null;
			if (race?.typed) this.typing = new Map(race.typed);
		});
	}

	now() {
		return Date.now();
	}

	openSocket() {
		const [client, server] = Object.values(new WebSocketPair());
		this.handleSession(server);
		return new Response(null, { status: 101, webSocket: client });
	}

	// ----- connections that outlive us -----

	handleSession(webSocket) {
		const sessionId = this.generateSessionId();
		this.registerSession(sessionId, webSocket);
		this.state.acceptWebSocket(webSocket);
		webSocket.serializeAttachment({ sessionId, order: this.getSessionOrder(sessionId), playerId: null });
		this.greetings.set(sessionId, setTimeout(() => this.closeSession(sessionId, 1008, 'No greeting'), GREETING_MS));
	}

	/** After a sleep: the same people are still here. */
	wake() {
		for (const webSocket of this.state.getWebSockets()) {
			const { sessionId, order, playerId } = webSocket.deserializeAttachment() ?? {};
			if (!sessionId) continue; // also the one that is just closing: that may be what woke us, and the others have to hear it
			this.sessions.set(sessionId, webSocket);
			this.sessionOrder.set(sessionId, order);
			this.nextSessionOrder = Math.max(this.nextSessionOrder, order + 1);
			if (playerId && order > this.getSessionOrder(this.playerToSession.get(playerId))) this.playerToSession.set(playerId, sessionId);
		}
	}

	async webSocketMessage(webSocket, data) {
		const message = this.parseMessage(data);
		if (typeof message?.type !== 'string') return;
		const { sessionId } = webSocket.deserializeAttachment();
		try {
			await this.handleMessage(message, {
				sessionId,
				webSocket,
				getPlayerId: () => webSocket.deserializeAttachment().playerId,
				setPlayerId: (playerId) => {
					webSocket.serializeAttachment({ ...webSocket.deserializeAttachment(), playerId });
					this.greeted(sessionId);
				},
			});
		} catch (error) {
			logger.error('Handling a message failed', { type: message.type, error: error?.message });
		}
	}

	async webSocketClose(webSocket) {
		try {
			webSocket.close(1000);
		} catch {
			// it is already gone
		}
		const { sessionId, playerId } = webSocket.deserializeAttachment();
		this.greeted(sessionId);
		await this.ready; // this can be what woke us
		this.handleSessionTermination(sessionId, playerId);
	}

	webSocketError(webSocket) {
		return this.webSocketClose(webSocket);
	}

	closeSession(sessionId, ...why) {
		const webSocket = this.sessions.get(sessionId);
		// it is nobody's from here on, also when we wake up before it is really gone
		webSocket?.serializeAttachment({ ...webSocket.deserializeAttachment(), playerId: null });
		super.closeSession(sessionId, ...why);
	}

	/** No longer waiting for a HELLO. A timer that is still running would keep us awake. */
	greeted(sessionId) {
		clearTimeout(this.greetings.get(sessionId));
		this.greetings.delete(sessionId);
	}

	// ----- the room -----

	/** Remember where we are, and wake up when the next thing is due. */
	async persist() {
		const { race } = this;
		await this.storage.put(STATE_KEY, race);
		const due = [...this.dueTimes(race), race.unsaved[0]?.retryAt].filter(Boolean);
		if (due.length) await this.storage.setAlarm(Math.min(...due));
	}

	/** The end of the room. Not before everything in it has been saved. */
	async forget() {
		await this.storage.deleteAll();
		this.race = null;
		// a page still open on it comes back, hears that it is over, and stops offering a rematch
		for (const sessionId of [...this.sessions.keys()]) this.closeSession(sessionId, 1000, 'Over');
	}

	async alarm() {
		await this.ready;
		await this.advance();
	}

	// ----- people coming and going -----

	isHere(playerId) {
		return this.playerToSession.has(playerId);
	}

	typed(playerId) {
		if (!this.typing.has(playerId)) this.typing.set(playerId, { keys: [], misses: 0, done: false, burst: false, refused: 0, first: 0 });
		return this.typing.get(playerId);
	}

	sendTo(playerId, message) {
		this.sendToPlayer(this.playerToSession.get(playerId), message);
	}

	broadcast(message) {
		this.everyone().forEach(({ id }) => this.sendTo(id, message));
	}

	toOthers(playerId, message) {
		this.everyone().forEach(({ id }) => { if (id !== playerId) this.sendTo(id, message); });
	}

	refuse(webSocket, error) {
		try {
			webSocket.send(JSON.stringify({ type: 'ERROR', error }));
			webSocket.close(1008, error);
		} catch {
			// already gone
		}
	}

	/** Checks who is behind a new connection and gives it to them. Null when it is not to be. */
	async letIn(message, { sessionId, webSocket, getPlayerId, setPlayerId }, whyNot) {
		if (getPlayerId()) return null;
		let playerId;
		try {
			playerId = await this.authenticateAndGetPlayerId(message);
		} catch {
			return this.refuse(webSocket, 'signed_out');
		}
		const error = await whyNot(playerId);
		if (error) return this.refuse(webSocket, error);
		// it may have closed while we were checking who it is
		if (!this.isSocketOpen(webSocket) || !this.claimSession(playerId, sessionId)) return null;
		setPlayerId(playerId);
		this.heardAt.set(playerId, this.now());
		return playerId;
	}

	async handleMessage(message, ctx) {
		await this.ready;
		if (ctx.getPlayerId()) this.heardAt.set(ctx.getPlayerId(), this.now());
		if (message.type === 'HELLO') return this.hello(message, ctx);
		if (message.type === 'PING') return this.sendToPlayer(ctx.sessionId, { type: 'PONG', c: message.c, s: this.now() });
		const playerId = ctx.getPlayerId();
		// a tab that was replaced by a newer one has no say any more
		if (!playerId || !this.race || this.playerToSession.get(playerId) !== ctx.sessionId) return;
		if (message.type === 'KEYS') return this.keys(playerId, message);
		if (message.type === 'DONE') return this.done(playerId, message);
		return this.receive(playerId, message);
	}

	keys(playerId, { at, from, t, misses }) {
		const { race } = this;
		if (at !== race.startAt || race.phase !== COUNTDOWN) return;
		if (!Number.isInteger(from) || from < 0 || !Array.isArray(t) || t.length > 2000) return;
		const mine = this.typed(playerId);
		// something on the way got lost: ask for it instead of guessing
		if (from > mine.keys.length) return this.sendTo(playerId, { type: 'RESEND', from: mine.keys.length });
		const start = mine.keys.length;
		const more = t.slice(start - from); // what we already have can come again
		const now = this.now() - race.startAt + TIMING.drift;
		if (!canFollow(mine.keys, more, { durationMs: this.durationMs(), letters: Infinity, now })) {
			// only a script can make a burst. Anything else can be a clock that runs ahead: we ask again at the end.
			if (Array.isArray(more) && isBurst(mine.keys, more)) mine.burst = true;
			mine.refused += 1;
			return;
		}
		// how many of these we had from nobody else yet: whoever plays back a rival is always behind them
		const theirs = Math.max(0, ...this.everyone().filter(({ id }) => id !== playerId).map(({ id }) => this.typed(id).keys.length));
		mine.first += Math.max(0, start + more.length - Math.max(start, theirs));
		mine.keys.push(...more);
		this.setMisses(mine, misses);
		if (more.length) this.toOthers(playerId, { type: 'KEYS', at, id: playerId, from: start, t: more });
	}

	setMisses(mine, misses) {
		if (Number.isInteger(misses) && misses > mine.misses && misses < 5000) mine.misses = misses;
	}

	async done(playerId, { at, count, misses }) {
		const { race } = this;
		if (at !== race.startAt || race.phase !== COUNTDOWN || this.now() < race.startAt + this.durationMs() - TIMING.drift) return;
		const mine = this.typed(playerId);
		if (count > mine.keys.length && mine.refused < REFUSALS) return this.sendTo(playerId, { type: 'RESEND', from: mine.keys.length });
		this.setMisses(mine, misses);
		mine.done = true;
		await this.advance();
	}

	/** Whether the race has waited long enough: everyone handed in, or whoever did not has had their time. */
	isOver(racers, end) {
		const now = this.now();
		const owing = racers.filter(({ id }) => !this.typed(id).done && !this.race.left.includes(id));
		const lost = owing.some(({ id }) => !this.isHere(id) || now - (this.heardAt.get(id) ?? 0) > TIMING.silent);
		if (!owing.length || now >= end + (lost ? TIMING.away : TIMING.lastKeys)) return true;
		if (now >= end + TIMING.lastKeys) this.race.deadline = end + TIMING.away;
		return false;
	}

	/** Writes finished races to the database, trying again later when it is not there. One at a time. */
	save() {
		this.saving ??= this.saveAll().finally(() => { this.saving = null; });
		return this.saving;
	}

	async saveAll() {
		const { race } = this;
		while (race.unsaved.length && race.unsaved[0].retryAt <= this.now()) {
			const entry = race.unsaved[0];
			try {
				await this.write(entry);
				race.unsaved.shift();
			} catch (error) {
				logger.error('Saving a race failed', { tries: entry.tries, error: error?.message });
				entry.retryAt = this.now() + TIMING.saveRetry[Math.min(entry.tries, TIMING.saveRetry.length - 1)];
				entry.tries += 1;
				// after a day of trying, something is wrong with the race and not with the database
				if (entry.tries > 150) race.unsaved.shift();
			}
		}
	}
}
