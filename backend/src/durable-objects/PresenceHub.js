import { DurableObject } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { friendIdsOf } from '../services/friends.js';
import { logger } from '../services/logger.js';
import { personOf } from '../services/presence.js';

/** A reload is not leaving. */
const LEAVE_MS = 8000;
/** The browser says "ping" every 25 seconds. Three missed ones and it is gone, whatever the socket says. */
const SILENT_MS = 80_000;
/** Someone with this many tabs open does not need another one. */
const MAX_TABS = 20;
const OPEN = 1;

/**
 * Whether one person is here, and how to reach them. Everybody has one of their own, so it does not matter how many
 * people are online; the only others it talks to are their friends'. It sleeps while nothing happens.
 *
 * In:  "ping", WHO (my friends changed, tell me again)
 * Out: "pong", FRIENDS {online: [id]}, FRIEND {id, online}, POKE {kind, …}
 */
export class PresenceHub extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
	}

	/** A new tab. The worker has already checked who it belongs to. */
	async fetch(request) {
		if (this.tabs().length >= MAX_TABS) return new Response('Too many tabs', { status: 429 });
		await this.ctx.storage.put('uid', new URL(request.url).searchParams.get('uid'));
		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({ since: Date.now() });
		this.ctx.waitUntil(this.meetFriends(server));
		return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'typiks' } });
	}

	async webSocketMessage(socket, text) {
		if (text === 'WHO') await this.meetFriends(socket);
	}

	async webSocketClose(socket) {
		try {
			socket.close(1000);
		} catch {
			// it is already gone
		}
		if (!this.isOnline()) await this.ctx.storage.setAlarm(Date.now() + LEAVE_MS);
	}

	webSocketError(socket) {
		return this.webSocketClose(socket);
	}

	async alarm() {
		if (!this.isOnline()) await this.tellFriends(false);
	}

	// ----- called by other people's --------------------------------------------

	isOnline() {
		return this.tabs().length > 0;
	}

	/** A friend came or went. Says whether we are here ourselves. */
	friendIs(id, online) {
		this.send({ type: 'FRIEND', id, online });
		return this.isOnline();
	}

	poke(what) {
		this.send({ type: 'POKE', ...what });
	}

	// ---------------------------------------------------------------------------

	tabs() {
		const now = Date.now();
		return this.ctx.getWebSockets().filter((socket) => {
			const heard = this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? socket.deserializeAttachment()?.since ?? 0;
			return socket.readyState === OPEN && now - heard < SILENT_MS;
		});
	}

	send(message, tabs = this.tabs()) {
		const text = JSON.stringify(message);
		for (const socket of tabs) {
			try {
				socket.send(text);
			} catch {
				// closing; it asks again when it is back
			}
		}
	}

	async meetFriends(socket) {
		try {
			this.send({ type: 'FRIENDS', online: await this.tellFriends(true) }, [socket]);
		} catch (error) {
			logger.error('Looking for friends failed', { error: error?.message });
		}
	}

	/** Tells every friend, and gives the ids of the ones who are here. */
	async tellFriends(online) {
		const uid = await this.ctx.storage.get('uid');
		const friends = await friendIdsOf(drizzle(this.env.DB), uid);
		const here = await Promise.all(friends.map((id) => personOf(this.env, id).friendIs(uid, online).catch(() => false)));
		return friends.filter((_, i) => here[i]);
	}
}
