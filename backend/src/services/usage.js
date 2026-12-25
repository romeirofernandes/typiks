import { sql } from 'drizzle-orm';
import { utcDay } from '../../../shared/race.js';
import { usageDays } from '../db/schema.js';

/** Counts one finished race for someone. `kind` is "live", "solo", "room" or "daily". Goes in the batch that saves the race. */
export function countRace(db, { userId, device, kind, now = Date.now() }) {
	return db
		.insert(usageDays)
		.values({ day: utcDay(now), userId, device, [kind]: 1 })
		.onConflictDoUpdate({ target: [usageDays.day, usageDays.userId, usageDays.device], set: { [kind]: sql`${usageDays[kind]} + 1` } });
}
