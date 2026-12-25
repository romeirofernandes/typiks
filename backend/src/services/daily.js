import { and, asc, count, desc, eq, exists, gt, isNotNull, lt, or } from 'drizzle-orm';
import { RANKED_SECONDS, accuracyOf, newSeed, utcDay } from '../../../shared/race.js';
import { dailyRaces, dailyRuns, users } from '../db/schema.js';
import { notBanned } from './fair-play.js';
import { countRace } from './usage.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** After the race, for someone whose connection has to come back first. */
const HAND_IN_MS = 10 * 60 * 1000;

export async function seedOf(db, day) {
	const find = () => db.select().from(dailyRaces).where(eq(dailyRaces.day, day));
	const [race] = await find();
	if (race) return race.seed;
	// the first two of the day can get here together; one seed wins and both read that one
	await db.insert(dailyRaces).values({ day, seed: newSeed() }).onConflictDoNothing();
	return (await find())[0].seed;
}

/** How many days in a row end today, or yesterday when today is still to come. `days` are newest first, on any device. */
export function streakOf(days, today) {
	const yesterday = utcDay(Date.parse(today) - DAY_MS);
	const unique = [...new Set(days)];
	if (unique[0] !== today && unique[0] !== yesterday) return 0;
	let streak = 1;
	while (unique[streak] === utcDay(Date.parse(unique[streak - 1]) - DAY_MS)) streak += 1;
	return streak;
}

/** Your one try. Starting twice gives the first start back, so a reload carries on where the clock is. */
export async function startDaily(db, { userId, device, now = Date.now() }) {
	const day = utcDay(now);
	const seed = await seedOf(db, day);
	const mine = and(eq(dailyRuns.userId, userId), eq(dailyRuns.device, device), eq(dailyRuns.day, day));
	const [created] = await db.insert(dailyRuns).values({ userId, device, day, startedAt: new Date(now) }).onConflictDoNothing().returning();
	const [run] = created ? [created] : await db.select().from(dailyRuns).where(mine);
	return { day, seed, startedAt: run.startedAt.getTime(), done: run.letters !== null };
}

/** Returns "saved", "done" (already handed in), "late", or "caught" when it was not a person: then it is not kept. */
export async function finishDaily(db, { userId, device, day, keys, misses, caught = false, now = Date.now() }) {
	const mine = and(eq(dailyRuns.userId, userId), eq(dailyRuns.device, device), eq(dailyRuns.day, day));
	const [run] = await db.select({ startedAt: dailyRuns.startedAt, letters: dailyRuns.letters }).from(dailyRuns).where(mine);
	if (!run || run.startedAt.getTime() + RANKED_SECONDS * 1000 + HAND_IN_MS < now) return 'late';
	if (run.letters !== null) return 'done';
	// nobody has typed for longer than they have been racing (the second is for clocks that run apart)
	if ((keys.at(-1) ?? 0) > now - run.startedAt.getTime() + 1000) return 'late';
	if (caught) return 'caught';
	await db.batch([
		db
			.update(dailyRuns)
			.set({ letters: keys.length, lastKey: keys.at(-1) ?? 0, accuracy: accuracyOf(keys.length, misses), keys })
			.where(mine),
		countRace(db, { userId, device, kind: 'daily', now }),
	]);
	return 'saved';
}

/** The day so far: the best runs, how many there are, and where you are among them. */
export async function dailyBoard(db, { userId, device, now = Date.now(), limit = 50 }) {
	const day = utcDay(now);
	const today = and(eq(dailyRuns.day, day), eq(dailyRuns.device, device), isNotNull(dailyRuns.letters), exists(db.select({ id: users.id }).from(users).where(and(eq(users.id, dailyRuns.userId), notBanned(new Date(now))))));
	const [top, [{ total }], [mine], days] = await db.batch([
		db
			.select({ username: users.username, letters: dailyRuns.letters, accuracy: dailyRuns.accuracy })
			.from(dailyRuns)
			.innerJoin(users, eq(users.id, dailyRuns.userId))
			.where(today)
			.orderBy(desc(dailyRuns.letters), asc(dailyRuns.lastKey))
			.limit(limit),
		db.select({ total: count() }).from(dailyRuns).where(today),
		db.select().from(dailyRuns).where(and(eq(dailyRuns.userId, userId), eq(dailyRuns.device, device), eq(dailyRuns.day, day))),
		db
			.select({ day: dailyRuns.day })
			.from(dailyRuns)
			.where(and(eq(dailyRuns.userId, userId), isNotNull(dailyRuns.letters)))
			.orderBy(desc(dailyRuns.day))
			.limit(800), // two devices, a bit over a year
	]);
	let me = null;
	if (mine && mine.letters !== null) {
		const [{ better }] = await db
			.select({ better: count() })
			.from(dailyRuns)
			.where(and(today, or(gt(dailyRuns.letters, mine.letters), and(eq(dailyRuns.letters, mine.letters), lt(dailyRuns.lastKey, mine.lastKey)))));
		me = { letters: mine.letters, accuracy: mine.accuracy, place: Math.min(better + 1, Math.max(total, 1)) }; // someone banned is not in the total
	}
	return { day, endsAt: Date.parse(day) + DAY_MS, total, top, me, started: Boolean(mine), streak: streakOf(days.map((row) => row.day), day) };
}
