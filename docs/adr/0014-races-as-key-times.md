# ADR-0014: A race is a list of key times

Status: Accepted
Date: 2026-12-25
Author: Romeiro Fernandes

## Context

Every mode had its own typing loop and its own idea of a score, the browser told the server how it was doing, and a dropped connection usually meant a lost race. Phones and keyboards raced each other. One object paired everybody and one object knew who was online.

## Decision

**One model.** A race is a seed, a start time and, per person, the milliseconds after the start at which each letter was typed. A wrong key is a miss and the caret stays where it is. Speed, accuracy, replays, recorded opponents, challenges and the daily race all come out of that one list. The rules live in `shared/race.js` and run unchanged in the browser and on the server.

**The browser keeps its keys, the server keeps the clock.** Keys go out in small batches with their position in the list. Whatever the server missed it asks for again, and a browser that reconnects sends everything it has. Losing a connection, or the Durable Object, in the middle of a race loses nothing. The server checks that the times are possible, decides who won, and flags typing that is too regular to be a person's.

**One object per thing.** `RaceRoom` holds what every live race needs; `GameRoom` (ranked) and `PrivateRoom` (friends) add their own rules. One queue per kind of keyboard only introduces people. `PresenceHub` is now one object per person: it talks to their friends' objects, and sleeps in between.

**Phones and keyboards never meet.** Queue, rating, leaderboard, daily race and recordings are all kept per device.

**No personal data.** `users.email` holds a placeholder. Usernames are chosen or made up, never taken from a Google name or an address.

## Consequences

- 15 seconds is the only ranked length. 30 and 60 exist in friend rooms.
- `WORDS_VERSION` has to go up whenever `shared/race-words.js` changes, or old recordings would play over the wrong words.
- `users.country`, `last_seen_at`, `next_word_condition`, `user_mode_stats`, `games`, `rooms`, `room_members` and `user_settings` are no longer read or written.
- `usage_days` counts races per person per day. `npm run usage` in `backend` prints the weekly report.

## Related decisions

- Supersedes [ADR-0009] and the queue and presence parts of [ADR-0004].
- Refines [ADR-0006] (no email is stored after an upgrade any more) and [ADR-0010].
