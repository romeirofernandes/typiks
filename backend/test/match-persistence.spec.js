import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { env } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { friendRequests, matchParticipants, matches, usageDays, users } from '../src/db/schema.js';
import { saveRoomRace } from '../src/services/match-results.js';
import { ensureSchema } from './schema.js';

// Exercises the DO -> service -> D1 seam end-to-end against the test pool's
// local D1 (schema applied by ensureSchema).
const db = drizzle(env.DB);

function seedUser(id, { username, email, rating = 800 } = {}) {
	return db.insert(users).values({
		id,
		username: username ?? id,
		email: email ?? `${id}@typiks.test`,
		rating,
		createdAt: new Date(),
	});
}

async function countRows({ table, column }) {
	const rows = await db.select({ column }).from(table);
	return rows.length;
}

describe('match persistence seams (real D1)', () => {
	beforeEach(async () => {
		await ensureSchema();
		await db.delete(matchParticipants);
		await db.delete(matches);
		await db.delete(usageDays);
		await db.delete(users);
	});

	describe('saveRoomRace', () => {
		const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
		const order = ids.map((id, i) => ({ id, team: i % 2, letters: 90 - i * 10, misses: 0, left: i === 7 }));
		const race = { id: 'AB12CD-1', code: 'AB12CD', device: 'keys', seconds: 30, seed: 9, startAt: Date.now(), order, teams: null };
		const saved = (id) => db.select().from(matchParticipants).where(eq(matchParticipants.matchId, id)).orderBy(matchParticipants.placement);
		beforeEach(async () => { for (const id of ids) await seedUser(id); });

		it('writes a full room, once', async () => {
			await saveRoomRace(db, race);
			await saveRoomRace(db, race);
			const people = await saved(race.id);
			expect(people).toHaveLength(8);
			expect(people[0]).toMatchObject({ userId: 'p0', placement: 1, result: 'win', wpm: 36, ratingBefore: null });
			expect(people[7]).toMatchObject({ result: 'loss', disconnected: 1 });
			expect(await countRows({ table: matches, column: matches.id })).toBe(1);
			expect((await db.select().from(usageDays)).map(({ room }) => room)).toEqual(Array(8).fill(1));
		});

		it('gives a win to everyone in the best team', async () => {
			await saveRoomRace(db, { ...race, teams: [{ team: 1, letters: 50 }, { team: 0, letters: 40 }] });
			expect((await saved(race.id)).filter(({ result }) => result === 'win').map(({ userId }) => userId)).toEqual(['p1', 'p3', 'p5', 'p7']);
		});
	});

	describe('foreign keys (migration 0010)', () => {
		async function foreignKeysFor(table) {
			const { results } = await env.DB.prepare(
				`select "table", "from", "to" from pragma_foreign_key_list('${table}')`
			).all();
			return results.map((row) => ({ from: row.from, to: row.to, table: row.table }));
		}

		it('declares the normalized-model foreign keys', async () => {
			const pk = await foreignKeysFor('match_participants');
			expect(pk).toContainEqual({ from: 'match_id', to: 'id', table: 'matches' });
			expect(pk).toContainEqual({ from: 'user_id', to: 'id', table: 'users' });
			expect(pk).toContainEqual({ from: 'opponent_id', to: 'id', table: 'users' });

			const us = await foreignKeysFor('user_settings');
			expect(us).toContainEqual({ from: 'user_id', to: 'id', table: 'users' });

			const rm = await foreignKeysFor('rooms');
			expect(rm).toContainEqual({ from: 'owner_id', to: 'id', table: 'users' });

			const members = await foreignKeysFor('room_members');
			expect(members).toContainEqual({ from: 'room_code', to: 'room_code', table: 'rooms' });
			expect(members).toContainEqual({ from: 'user_id', to: 'id', table: 'users' });
		});

		it('enforces the match_participants -> matches foreign key', async () => {
			await seedUser('carol');

			await expect(
				db.insert(matchParticipants).values({
					matchId: 'no-such-match',
					userId: 'carol',
					score: 0,
					opponentScore: 0,
					progress: 0,
					correctChars: 0,
					createdAt: new Date(),
				})
			).rejects.toThrow(/insert into "match_participants"/i);
		});
	});
});

describe('pending-only unique indexes', () => {
	beforeAll(ensureSchema);

	it('lets a friend request be re-sent after a rejection', async () => {
		await seedUser('fr_a');
		await seedUser('fr_b');
		const row = (id, status) => ({
			id,
			senderId: 'fr_a',
			receiverId: 'fr_b',
			status,
			createdAt: new Date(),
		});
		await db.insert(friendRequests).values(row('fr_1', 'rejected'));
		await db.insert(friendRequests).values(row('fr_2', 'pending'));
		await expect(db.insert(friendRequests).values(row('fr_3', 'pending'))).rejects.toThrow();
	});
});
