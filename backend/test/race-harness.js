/**
 * Letters the way hands type them: quick inside a word, a breath after it, no two gaps the same.
 * On average one every `step` ms, and another rhythm for every `count`.
 */
export const humanKeys = (count, step = 100) => {
	const PACE = [0.7, 0.55, 0.85, 0.6, 2.3];
	let at = 0;
	return Array.from({ length: count }, (_, i) => {
		const key = Math.round(at);
		at += step * (PACE[i % 5] + (((i + count) * 7919) % 31) / 100 - 0.15);
		return key;
	});
};

export function memoryStorage() {
	const data = new Map();
	return {
		data,
		alarm: null,
		async get(key) { return structuredClone(data.get(key)); },
		async put(key, value) { data.set(key, structuredClone(value)); },
		async setAlarm(at) { this.alarm = at; },
		async deleteAll() { data.clear(); },
	};
}

/** What Cloudflare gives a room. A real restart cuts every connection; after a sleep (`asleep`) they are all still there. */
export function roomState(storage, asleep = false) {
	if (!asleep) storage.sockets = [];
	return {
		storage,
		acceptWebSocket: (socket) => storage.sockets.push(socket),
		getWebSockets: () => storage.sockets.filter(({ gone }) => !gone),
		setWebSocketAutoResponse() {},
	};
}

/** One tab, talking to a room the way a browser does. */
export class Browser {
	constructor(room, id, hello = {}) {
		this.room = room;
		this.id = id;
		this.hello = hello;
	}
	connect() {
		const inbox = (this.inbox = []);
		let attachment = null;
		const socket = (this.socket = {
			readyState: 1,
			serializeAttachment: (value) => { attachment = structuredClone(value); },
			deserializeAttachment: () => structuredClone(attachment),
			send: (text) => inbox.push(JSON.parse(text)),
			close: (code, reason) => {
				if (socket.readyState === 1) this.closed = reason;
				socket.readyState = 3;
			},
		});
		this.room.handleSession(socket);
		return this.say({ type: 'HELLO', idToken: this.id, ...this.hello });
	}
	say(message) {
		return this.room.webSocketMessage(this.socket, JSON.stringify(message));
	}
	drop() {
		this.socket.readyState = 3;
		const { socket } = this;
		return this.room.webSocketClose(socket).then(() => { socket.gone = true; });
	}
	last(type) {
		return this.inbox.findLast((message) => message.type === type);
	}
	type(t, from = 0, misses = 0) {
		return this.say({ type: 'KEYS', at: this.room.race.startAt, from, t, misses });
	}
	finish(count, misses = 0) {
		return this.say({ type: 'DONE', at: this.room.race.startAt, count, misses });
	}
}
