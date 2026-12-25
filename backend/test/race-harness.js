export const humanKeys = (count, step = 100) => Array.from({ length: count }, (_, i) => i * step + ((i * 37) % 60));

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

/** One tab, talking to a room the way a browser does. */
export class Browser {
	constructor(room, id, hello = {}) {
		this.room = room;
		this.id = id;
		this.hello = hello;
	}
	connect() {
		const inbox = (this.inbox = []);
		this.listeners = {};
		const socket = (this.socket = {
			readyState: 1,
			accept() {},
			addEventListener: (name, listener) => { this.listeners[name] = listener; },
			send: (text) => inbox.push(JSON.parse(text)),
			close: (code, reason) => { socket.readyState = 3; this.closed = reason; },
		});
		this.room.handleSession(socket);
		return this.say({ type: 'HELLO', idToken: this.id, ...this.hello });
	}
	say(message) {
		return this.listeners.message({ data: JSON.stringify(message) });
	}
	drop() {
		this.socket.readyState = 3;
		this.listeners.close();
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
