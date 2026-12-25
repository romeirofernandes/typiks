import { env } from 'cloudflare:test';
import { drizzle } from 'drizzle-orm/d1';
import { beforeAll, expect, it } from 'vitest';
import report from '../scripts/usage.sql?raw';
import { usageDays } from '../src/db/schema.js';
import { countRace } from '../src/services/usage.js';
import { ensureSchema } from './schema.js';

const db = drizzle(env.DB);
const DAY = 24 * 60 * 60 * 1000;
beforeAll(ensureSchema);

it('adds up what each person raced in a day, and who came back', async () => {
	const now = Date.now();
	const race = (userId, kind, at = now, device = 'keys') => countRace(db, { userId, device, kind, now: at });
	await db.batch([race('ann', 'live'), race('ann', 'live'), race('ann', 'daily'), race('bob', 'solo', now, 'thumbs'), race('ann', 'room', now - 7 * DAY)]);
	expect(await db.select().from(usageDays)).toContainEqual({ day: new Date(now).toISOString().slice(0, 10), userId: 'ann', device: 'keys', live: 2, solo: 0, room: 0, daily: 1 });
	const { results } = await env.DB.prepare(report).all();
	expect(results).toHaveLength(2);
	expect(results[0]).toMatchObject({ racers: 2, three_or_more: 1, three_or_more_pct: 50, also_last_week_pct: 50, live_races: 2, solo_races: 1, daily_races: 1, on_a_phone: 1 });
	expect(results[1]).toMatchObject({ racers: 1, three_or_more: 0, room_races: 1 });
});
