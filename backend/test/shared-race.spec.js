import { describe, expect, it } from 'vitest';
import { canFollow, compareRuns, looksScripted, textFor, wpmOf } from '../../shared/race.js';
import { WORDS } from '../../shared/race-words.js';

const race = { durationMs: 15_000, letters: 500 };

describe('race text', () => {
	it('is the same for the same seed and different for another', () => {
		expect(textFor(42, 15)).toBe(textFor(42, 15));
		expect(textFor(42, 15)).not.toBe(textFor(43, 15));
	});

	it('has only plain lowercase words and never repeats one within ten', () => {
		expect(WORDS.every((word) => /^[a-z]+$/.test(word))).toBe(true);
		const words = textFor(7, 60).split(' ');
		words.forEach((word, i) => expect(words.slice(Math.max(0, i - 10), i)).not.toContain(word));
	});

	it('is longer than anyone can type', () => {
		for (const seconds of [15, 30, 60]) expect(wpmOf(textFor(9, seconds).length, seconds * 1000)).toBeGreaterThan(300);
	});
});

describe('canFollow', () => {
	it('takes keys in order, including two at the same moment', () => {
		expect(canFollow([100, 200], [200, 340], race)).toBe(true);
		expect(canFollow([], [], race)).toBe(true);
	});

	it.each([
		['going back in time', [100, 200], [150]],
		['before the start', [], [-1]],
		['after the end', [], [15_001]],
		['not whole numbers', [], [12.5]],
		['not numbers', [], ['12']],
		['not a list', [], null],
	])('refuses keys %s', (_, keys, more) => expect(canFollow(keys, more, race)).toBe(false));

	it('refuses keys that have not happened yet', () => {
		expect(canFollow([], [900], { ...race, now: 500 })).toBe(false);
	});

	it('refuses more letters than the text has', () => {
		expect(canFollow([1, 2], [3], { ...race, letters: 2 })).toBe(false);
	});

	it('refuses a burst no hands can make, also when it is split over two messages', () => {
		const burst = Array.from({ length: 31 }, (_, i) => i * 10);
		expect(canFollow([], burst, race)).toBe(false);
		expect(canFollow(burst.slice(0, 20), burst.slice(20), race)).toBe(false);
		expect(canFollow([], burst.map((t) => t * 4), race)).toBe(true);
	});
});

describe('looksScripted', () => {
	it('catches an even rhythm and leaves a human one alone', () => {
		expect(looksScripted(Array.from({ length: 80 }, (_, i) => i * 90 + (i % 2)))).toBe(true);
		let at = 0;
		expect(looksScripted(Array.from({ length: 80 }, (_, i) => (at += 70 + ((i * 37) % 90))))).toBe(false);
		expect(looksScripted([1, 2, 3])).toBe(false);
	});
});

describe('compareRuns', () => {
	it('goes by letters, then by who got there first', () => {
		expect(compareRuns([1, 2, 3], [1, 2])).toBeGreaterThan(0);
		expect(compareRuns([1, 2], [1, 5])).toBeGreaterThan(0);
		expect(compareRuns([], [])).toBe(0);
	});
});
