import { and, desc, eq, gte, inArray, or, sql } from 'drizzle-orm';
import { friendRequests, friendships, roomInvites, users } from '../db/schema.js';
import { generateEntityId } from './ids.js';

const PENDING = 'pending';
const ACCEPTED = 'accepted';
const REJECTED = 'rejected';
/** Rooms close when they are empty; an invite to one is worth nothing the day after. */
const INVITE_MS = 60 * 60 * 1000;
const MAX_FRIENDS = 300;

/** A friendship is one row, with the lower id first. */
const pairOf = (one, other) => (one < other ? { userA: one, userB: other } : { userA: other, userB: one });
const isPair = (one, other) => {
	const { userA, userB } = pairOf(one, other);
	return and(eq(friendships.userA, userA), eq(friendships.userB, userB));
};
// Never put two of these in one `or`: SQLite gives up planning that over the index on pending requests.
const isAsking = (from, to) => and(eq(friendRequests.senderId, from), eq(friendRequests.receiverId, to), eq(friendRequests.status, PENDING));

export async function friendIdsOf(db, uid) {
	const rows = await db
		.select()
		.from(friendships)
		.where(or(eq(friendships.userA, uid), eq(friendships.userB, uid)))
		.limit(MAX_FRIENDS);
	return rows.map(({ userA, userB }) => (userA === uid ? userB : userA));
}

export function friendsOf(db, uid) {
	return db
		.select({ id: users.id, username: users.username })
		.from(friendships)
		.innerJoin(users, eq(users.id, sql`case when ${friendships.userA} = ${uid} then ${friendships.userB} else ${friendships.userA} end`))
		.where(or(eq(friendships.userA, uid), eq(friendships.userB, uid)))
		.limit(MAX_FRIENDS);
}

export async function areFriends(db, one, other) {
	return (await db.select({ userA: friendships.userA }).from(friendships).where(isPair(one, other))).length > 0;
}

/** Everything someone still has to answer, and what they asked themselves. */
export async function waitingFor(db, uid, now = Date.now()) {
	const asked = (mine, theirs) =>
		db
			.select({ id: friendRequests.id, username: users.username })
			.from(friendRequests)
			.innerJoin(users, eq(users.id, theirs))
			.where(and(eq(mine, uid), eq(friendRequests.status, PENDING)))
			.orderBy(desc(friendRequests.createdAt))
			.limit(50);
	const [incoming, outgoing, invites] = await db.batch([
		asked(friendRequests.receiverId, friendRequests.senderId),
		asked(friendRequests.senderId, friendRequests.receiverId),
		db
			.select({ id: roomInvites.id, username: users.username, code: roomInvites.roomCode })
			.from(roomInvites)
			.innerJoin(users, eq(users.id, roomInvites.inviterId))
			.where(and(eq(roomInvites.inviteeId, uid), eq(roomInvites.status, PENDING), gte(roomInvites.createdAt, new Date(now - INVITE_MS))))
			.orderBy(desc(roomInvites.createdAt))
			.limit(20),
	]);
	return { incoming, outgoing, invites };
}

/** People whose name starts with `text`, each with what they are to you: "friend", "asked", "asking" or null. */
export async function findPeople(db, uid, text) {
	const name = sql`lower(${users.username})`;
	// from "ann" up to "ann" followed by the last character there is: the index can answer that, "contains" it cannot
	const found = await db
		.select({ id: users.id, username: users.username })
		.from(users)
		.where(and(sql`${name} >= ${text}`, sql`${name} < ${`${text}\u{10ffff}`}`, sql`${users.id} <> ${uid}`))
		.orderBy(name)
		.limit(8);
	if (!found.length) return [];
	const ids = found.map(({ id }) => id);
	const asking = (mine, theirs) => db.select({ id: theirs }).from(friendRequests).where(and(eq(mine, uid), inArray(theirs, ids), eq(friendRequests.status, PENDING)));
	const [friends, askedByMe, askingMe] = await db.batch([
		db.select().from(friendships).where(or(and(eq(friendships.userA, uid), inArray(friendships.userB, ids)), and(eq(friendships.userB, uid), inArray(friendships.userA, ids)))),
		asking(friendRequests.senderId, friendRequests.receiverId),
		asking(friendRequests.receiverId, friendRequests.senderId),
	]);
	const relation = (id) => {
		if (friends.some(({ userA, userB }) => userA === id || userB === id)) return 'friend';
		if (askedByMe.some((row) => row.id === id)) return 'asked';
		return askingMe.some((row) => row.id === id) ? 'asking' : null;
	};
	return found.map((person) => ({ ...person, relation: relation(person.id) }));
}

async function becomeFriends(db, one, other) {
	const now = new Date();
	const accept = (from, to) => db.update(friendRequests).set({ status: ACCEPTED, respondedAt: now }).where(isAsking(from, to));
	await db.batch([
		// both can have asked at the same moment; one yes answers both
		accept(one, other),
		accept(other, one),
		db.insert(friendships).values({ ...pairOf(one, other), createdAt: now }).onConflictDoNothing(),
	]);
}

/** Asks someone to be friends. Gives { state, id? }: "unknown", "self", "already", "waiting", "asked", or "friends" when they had asked you. */
export async function askToBeFriends(db, uid, username) {
	const [person] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${username}`);
	if (!person) return { state: 'unknown' };
	const { id } = person;
	if (id === uid) return { state: 'self' };
	if (await areFriends(db, uid, id)) return { state: 'already' };
	const [theirs] = await db.select({ id: friendRequests.id }).from(friendRequests).where(isAsking(id, uid));
	if (theirs) {
		await becomeFriends(db, uid, id);
		return { state: 'friends', id };
	}
	const [asked] = await db
		.insert(friendRequests)
		.values({ id: generateEntityId('friend_req'), senderId: uid, receiverId: id, status: PENDING, createdAt: new Date() })
		.onConflictDoNothing()
		.returning();
	return asked ? { state: 'asked', id } : { state: 'waiting' };
}

/** Answers a request someone sent you. Gives the id of who it was from, or null when there is nothing to answer. */
export async function answerRequest(db, uid, requestId, accept) {
	const mine = and(eq(friendRequests.id, requestId), eq(friendRequests.receiverId, uid), eq(friendRequests.status, PENDING));
	const [request] = await db.select({ from: friendRequests.senderId }).from(friendRequests).where(mine);
	if (!request) return null;
	if (accept) await becomeFriends(db, request.from, uid);
	else await db.update(friendRequests).set({ status: REJECTED, respondedAt: new Date() }).where(mine);
	return request.from;
}

export async function endFriendship(db, uid, id) {
	const [[ended]] = await db.batch([
		db.delete(friendships).where(isPair(uid, id)).returning(),
		db.delete(friendRequests).where(isAsking(uid, id)),
		db.delete(friendRequests).where(isAsking(id, uid)),
	]);
	return Boolean(ended);
}

/** Asking again for the same room replaces the first time. */
export async function inviteToRoom(db, uid, inviteeId, code) {
	const id = generateEntityId('room_invite');
	await db.batch([
		db
			.delete(roomInvites)
			.where(and(eq(roomInvites.roomCode, code), eq(roomInvites.inviterId, uid), eq(roomInvites.inviteeId, inviteeId), eq(roomInvites.status, PENDING))),
		db.insert(roomInvites).values({ id, roomCode: code, inviterId: uid, inviteeId, status: PENDING, createdAt: new Date() }),
	]);
	return id;
}

export async function answerInvite(db, uid, inviteId, accept) {
	const [answered] = await db
		.update(roomInvites)
		.set({ status: accept ? ACCEPTED : REJECTED, respondedAt: new Date() })
		.where(and(eq(roomInvites.id, inviteId), eq(roomInvites.inviteeId, uid), eq(roomInvites.status, PENDING)))
		.returning({ id: roomInvites.id });
	return Boolean(answered);
}
