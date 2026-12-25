// The rules of a race. The server and the browser both run this file, so they can never disagree about a score.
//
// You type the text straight through, spaces included. A wrong key does nothing except count as a miss: the caret waits
// for the right one. So a whole race is one list, `keys`: when each letter landed, in ms after the start.
import { WORDS } from './race-words.js';

export const RANKED_SECONDS = 15;
export const SECONDS = [15, 30, 60];
/** Phones only ever race phones. */
export const DEVICES = ['keys', 'thumbs'];
export const COUNTDOWN_MS = 3000;
export const ROOM_SIZE = 8;
export const MAX_TEAMS = 4;

/** More than anyone can type: 360 words a minute, held for a whole second. */
const MAX_KEYS_PER_SECOND = 30;
/** Enough text that the fastest person alive cannot run out. */
const WORDS_PER_SECOND = 6;

export const isDevice = (value) => DEVICES.includes(value);
export const isSeconds = (value) => SECONDS.includes(value);

function random(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
	};
}

/** The same seed always gives the same text. No word comes back until ten others have passed. */
export function textFor(seed, seconds) {
	const next = random(seed);
	const words = [];
	while (words.length < seconds * WORDS_PER_SECOND) {
		const word = WORDS[Math.floor(next() * WORDS.length)];
		if (!words.slice(-10).includes(word)) words.push(word);
	}
	return words.join(' ');
}

export function newSeed() {
	return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function wpmOf(letters, ms) {
	return ms > 0 ? letters / 5 / (ms / 60_000) : 0;
}

export function accuracyOf(letters, misses) {
	return letters + misses > 0 ? (letters / (letters + misses)) * 100 : 100;
}

/**
 * Whether `more` can follow `keys`: whole numbers, in order, inside the race, and no faster than a person.
 * `now` is ms since the start, or Infinity when the race is long over.
 */
export function canFollow(keys, more, { durationMs, letters, now = Infinity }) {
	if (!Array.isArray(more) || keys.length + more.length > letters) return false;
	const at = (i) => (i < keys.length ? keys[i] : more[i - keys.length]);
	for (let i = keys.length; i < keys.length + more.length; i++) {
		const t = at(i);
		if (!Number.isInteger(t) || t < 0 || t > durationMs || t > now) return false;
		if (i > 0 && t < at(i - 1)) return false;
		if (i >= MAX_KEYS_PER_SECOND && t - at(i - MAX_KEYS_PER_SECOND) < 1000) return false;
	}
	return true;
}

/** A person's rhythm is uneven. A script that sleeps between keys is not. */
export function looksScripted(keys) {
	if (keys.length < 40) return false;
	const gaps = keys.slice(1).map((t, i) => t - keys[i]);
	const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
	const spread = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / gaps.length);
	return spread / mean < 0.12;
}

/** More letters wins. Level on letters, whoever got there first. */
export function compareRuns(a, b) {
	if (a.length !== b.length) return a.length - b.length;
	return (b.at(-1) ?? 0) - (a.at(-1) ?? 0);
}

/** The daily race changes at midnight UTC, for everyone at once. */
export function utcDay(now = Date.now()) {
	return new Date(now).toISOString().slice(0, 10);
}
