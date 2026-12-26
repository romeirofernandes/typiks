import { DurableObject } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { usageDays, users } from '../db/schema.js';

/** However fast games end, a page hears of it once in this long. */
const TELL_MS = 1000;
/** More pages than this at once and the rest only get the number they loaded with. */
const MAX_PAGES = 10_000;

/** What there was before we kept count. Friends' races are not in it: those were only written down per person. */
async function countSoFar(db) {
	const [[{ live }], [{ alone }]] = await db.batch([
		db.select({ live: sql`coalesce(sum(${users.gamesPlayed}), 0)` }).from(users),
		db.select({ alone: sql`coalesce(sum(${usageDays.solo} + ${usageDays.daily}), 0)` }).from(usageDays),
	]);
	return Math.round(live / 2) + alone; // a live race counts for both players
}

/**
 * How many games have been finished on typiks, and every front page that is showing it. There is one of these. It reads
 * the database once in its life, and sleeps while nothing happens.
 *
 * In:  "ping"
 * Out: "pong", and the number, whenever it is another one
 */
export class GameCounter extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.toldAt = 0;
		this.telling = null;
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
		ctx.blockConcurrencyWhile(async () => {
			this.games = await ctx.storage.get('games');
			if (this.games !== undefined) return;
			this.games = await countSoFar(drizzle(env.DB));
			await ctx.storage.put('games', this.games);
		});
	}

	/** A front page that wants to know. */
	fetch() {
		if (this.ctx.getWebSockets().length >= MAX_PAGES) return new Response('Too many pages', { status: 503 });
		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		server.send(String(this.games));
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketClose(socket) {
		try {
			socket.close(1000);
		} catch {
			// it is already gone
		}
	}

	count() {
		return this.games;
	}

	async add() {
		this.games += 1;
		this.tell();
		await this.ctx.storage.put('games', this.games);
	}

	tell() {
		if (this.telling) return;
		const wait = this.toldAt + TELL_MS - Date.now();
		if (wait > 0) {
			this.telling = setTimeout(() => {
				this.telling = null;
				this.tell();
			}, wait);
			return;
		}
		this.toldAt = Date.now();
		for (const socket of this.ctx.getWebSockets()) {
			try {
				socket.send(String(this.games));
			} catch {
				// closing
			}
		}
	}
}
