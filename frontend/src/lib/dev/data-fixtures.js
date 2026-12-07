// Dev-only worst-case data. Never imported in production: every caller gates
// the dynamic import behind `import.meta.env.DEV`, so Vite drops this file
// from the prod bundle entirely.
//
// Usage: add `?data=worst` (or `empty`, `one`) to any URL while running the
// dev server. The choice sticks in sessionStorage so in-app navigation keeps
// it; `?data=demo` (or the toggle) goes back to real API data.
//
// Values are realistic, not random: usernames hit the backend limit
// (3-24 chars, [a-z0-9._-], see backend/src/services/validation.js), guest
// names follow backend/src/utils/guest.js, team names hit the 24-char cap in
// PrivateRoom.sanitizeTeamName, and the country is the longest in
// backend/src/data/iso-countries.json.

export const FIXTURE_MODES = ["demo", "worst", "empty", "one"];
const STORAGE_KEY = "typiks:data-fixture";

export function getFixtureMode() {
  if (typeof window === "undefined") return "demo";
  let mode = null;
  try {
    mode = new URLSearchParams(window.location.search).get("data");
    if (mode && FIXTURE_MODES.includes(mode)) {
      if (mode === "demo") window.sessionStorage.removeItem(STORAGE_KEY);
      else window.sessionStorage.setItem(STORAGE_KEY, mode);
      return mode;
    }
    mode = window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    // storage blocked: fall back to the URL only
  }
  return FIXTURE_MODES.includes(mode) ? mode : "demo";
}

export function setFixtureMode(mode) {
  const url = new URL(window.location.href);
  if (mode === "demo") url.searchParams.delete("data");
  else url.searchParams.set("data", mode);
  window.history.replaceState(window.history.state, "", url);
  try {
    if (mode === "demo") window.sessionStorage.removeItem(STORAGE_KEY);
    else window.sessionStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

// Mixed on purpose: row 1 is the 24-char unbreakable max, row 2 the 3-char
// min, then guest names, dotted/underscored handles, etc.
const WORST_NAMES = [
  "konstantin.oberhauser.w1",
  "kai",
  "aleksandra-wisniewska-k9",
  "CleverPanther91",
  "bartholomew_fitzgerald_3",
  "o_o",
  "xx_dark-phoenix_xx_2009",
  "christopher.montgomery3",
  "wilhelmina_mcwhorter_mw",
  "j.r",
  "FrostyFalcon88",
  "seanobrien.osuilleabhain",
];
const SELF_NAME = "konstantin.oberhauser.w1";
const ONE_NAME = "kai";
const LONGEST_COUNTRY = "Saint Helena, Ascension and Tristan da Cunha";
const WORST_TEAM_NAMES = [
  "Benachrichtigungseinstel",
  "王秀英战队",
  "🦊 Fox Squad 👩🏽‍💻",
  "Team Alpha",
  "the semicolons of doom!!",
  "Ω",
];

function daysAgoIso(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function dateOnly(days) {
  return daysAgoIso(days).slice(0, 10);
}

function fakeId(i) {
  return `dev-fixture-user-${i}`;
}

const WORST_RATINGS = [3104, 812, 2847, 400, 1999, 1000, 1600, 1399, 2210, 799, 1200, 1401];

function worstUser(i) {
  const name = WORST_NAMES[i % WORST_NAMES.length];
  const rating = WORST_RATINGS[i % WORST_RATINGS.length];
  const gamesPlayed = [12840, 1, 0, 482, 128402, 3, 99, 1000, 57, 2, 7, 11839][i % 12];
  const gamesWon = Math.round(gamesPlayed * [0.667, 1, 0, 0.5, 0.93, 0.333, 0.12, 0.5, 0.7, 0, 0.42, 0.61][i % 12]);
  return {
    id: fakeId(i),
    username: name,
    rating,
    gamesPlayed,
    gamesWon,
    gamesLost: gamesPlayed - gamesWon,
    online: i % 3 !== 1,
  };
}

function statsFor(mode, real) {
  if (mode === "empty") {
    return {
      ...real,
      gamesPlayed: 0,
      gamesWon: 0,
      gamesLost: 0,
      winRate: 0,
      modeStats: [15, 30, 60].map((modeSeconds) => ({
        modeSeconds,
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        gamesDrawn: 0,
        totalScore: 0,
        averageScore: 0,
        rating: 800,
      })),
    };
  }
  if (mode === "one") {
    return {
      ...real,
      username: ONE_NAME,
      gamesPlayed: 1,
      gamesWon: 1,
      gamesLost: 0,
      winRate: 100,
      rating: 816,
      modeStats: [15, 30, 60].map((modeSeconds) => ({
        modeSeconds,
        gamesPlayed: 1,
        gamesWon: 1,
        gamesLost: 0,
        gamesDrawn: 0,
        totalScore: 41,
        averageScore: 41,
        rating: 816,
      })),
    };
  }
  return {
    ...real,
    username: SELF_NAME,
    gamesPlayed: 128402,
    gamesWon: 85642,
    gamesLost: 42760,
    rating: 3104,
    winRate: 66.7,
    modeStats: [
      { modeSeconds: 15, gamesPlayed: 1, gamesWon: 0, gamesLost: 0, gamesDrawn: 1, totalScore: 37, averageScore: 37, rating: 801 },
      { modeSeconds: 30, gamesPlayed: 116563, gamesWon: 80001, gamesLost: 36562, gamesDrawn: 0, totalScore: 16652283, averageScore: 142.857142857, rating: 3104 },
      { modeSeconds: 60, gamesPlayed: 11838, gamesWon: 5641, gamesLost: 6197, gamesDrawn: 0, totalScore: 3640000, averageScore: 307.4844, rating: 400 },
    ],
  };
}

function activityFor(mode, real) {
  const days = Array.isArray(real?.activity) ? real.activity : [];
  if (mode === "empty") {
    return { ...real, maxCount: 0, activity: days.map((d) => ({ ...d, count: 0 })) };
  }
  if (mode === "one") {
    return {
      ...real,
      maxCount: 1,
      activity: days.map((d, i) => ({ ...d, count: i === days.length - 1 ? 1 : 0 })),
    };
  }
  const activity = days.map((d, i) => ({
    ...d,
    count: i === days.length - 3 ? 1284 : i % 7 === 0 ? 0 : (i * 37) % 11 === 0 ? 1 : (i * 13) % 97,
  }));
  return { ...real, maxCount: 1284, activity };
}

function ratingTrendFor(mode, real) {
  if (mode === "empty") return { ...real, points: [] };
  if (mode === "one") {
    return { ...real, points: [{ index: 1, gameId: "dev-g-1", rating: 816, score: 41, date: dateOnly(0) }] };
  }
  const points = Array.from({ length: 120 }, (_, i) => {
    const swing = Math.round(Math.sin(i / 6) * 900 + Math.cos(i / 2.3) * 300);
    return {
      index: i + 1,
      gameId: `dev-g-${i}`,
      rating: Math.max(100, 1700 + swing + (i === 60 ? 1400 : 0)),
      score: (i * 53) % 400,
      // a burst of games on the same day, then gaps
      date: dateOnly(Math.max(0, 300 - i * 2 - (i > 100 ? 0 : 40))),
    };
  });
  return { ...real, points };
}

function notificationsFor(mode) {
  if (mode === "empty") return { pendingFriendRequests: 0, pendingRoomInvites: 0, total: 0 };
  if (mode === "one") return { pendingFriendRequests: 1, pendingRoomInvites: 0, total: 1 };
  return { pendingFriendRequests: 120, pendingRoomInvites: 4, total: 124 };
}

function friendsFor(mode) {
  if (mode === "empty") return { friends: [] };
  if (mode === "one") return { friends: [{ ...worstUser(1), username: ONE_NAME, friendsSince: daysAgoIso(1) }] };
  return {
    friends: Array.from({ length: 24 }, (_, i) => ({
      ...worstUser(i),
      id: fakeId(i),
      friendsSince: daysAgoIso(i * 40),
    })),
  };
}

function friendRequestsFor(mode) {
  if (mode === "empty") return { incoming: [], outgoing: [] };
  if (mode === "one") {
    return {
      incoming: [{ id: "dev-fr-in-0", senderId: fakeId(1), senderUsername: ONE_NAME, senderRating: 800, senderOnline: true, createdAt: daysAgoIso(0) }],
      outgoing: [{ id: "dev-fr-out-0", receiverId: fakeId(2), receiverUsername: "j.r", receiverRating: 801, receiverOnline: false, createdAt: daysAgoIso(1) }],
    };
  }
  return {
    incoming: [0, 2, 4, 1, 6, 3].map((n, i) => {
      const u = worstUser(n);
      return { id: `dev-fr-in-${i}`, senderId: u.id, senderUsername: u.username, senderRating: u.rating, senderOnline: u.online, createdAt: daysAgoIso(i) };
    }),
    outgoing: [8, 7, 5, 9, 10].map((n, i) => {
      const u = worstUser(n);
      return { id: `dev-fr-out-${i}`, receiverId: u.id, receiverUsername: u.username, receiverRating: u.rating, receiverOnline: u.online, createdAt: daysAgoIso(i) };
    }),
  };
}

function roomInvitesFor(mode) {
  if (mode === "empty") return { invites: [] };
  const base = [
    { n: 0, code: "W0RST9" },
    { n: 4, code: "MMMMMM" },
    { n: 1, code: "A1B2C3" },
    { n: 6, code: "WWWWWW" },
  ];
  const rows = (mode === "one" ? base.slice(2, 3) : base).map(({ n, code }, i) => {
    const u = worstUser(n);
    return {
      id: `dev-ri-${i}`,
      roomCode: code,
      status: "pending",
      createdAt: daysAgoIso(0),
      inviterId: u.id,
      inviterUsername: u.username,
      inviterOnline: u.online,
    };
  });
  return { invites: rows };
}

function searchFor(mode) {
  if (mode === "empty") return { users: [] };
  const n = mode === "one" ? 1 : WORST_NAMES.length;
  return {
    users: Array.from({ length: n }, (_, i) => {
      const u = worstUser(mode === "one" ? 1 : i);
      return {
        id: u.id,
        username: u.username,
        rating: u.rating,
        isFriend: i % 4 === 1,
        hasOutgoingRequest: i % 4 === 2,
        hasIncomingRequest: i % 4 === 3,
      };
    }),
  };
}

function leaderboardFor(mode) {
  if (mode === "empty") return { leaderboard: [] };
  if (mode === "one") {
    return { leaderboard: [{ rank: 1, username: ONE_NAME, rating: 816, gamesPlayed: 1, gamesWon: 1, gamesLost: 0, winRate: "100.0" }] };
  }
  // backend caps at 10 rows (routes/users/stats.js)
  return {
    leaderboard: Array.from({ length: 10 }, (_, i) => {
      const u = worstUser(i);
      const rating = 3104 - i * 211;
      const winRate = u.gamesPlayed > 0 ? ((u.gamesWon / u.gamesPlayed) * 100).toFixed(1) : 0;
      return { rank: i + 1, username: u.username, rating, gamesPlayed: u.gamesPlayed, gamesWon: u.gamesWon, gamesLost: u.gamesLost, winRate };
    }),
  };
}

function userDetailFor(mode, real) {
  const user = real?.user || {};
  if (mode === "empty") return { ...real, user: { ...user, country: null } };
  if (mode === "one") return { ...real, user: { ...user, username: ONE_NAME, gamesPlayed: 1, gamesWon: 1 } };
  return { ...real, user: { ...user, username: SELF_NAME, country: LONGEST_COUNTRY, gamesPlayed: 128402, rating: 3104, nextWordCondition: "manual" } };
}

// The globe reads markerCountries (countries with >= minUsers players)
function globeFor(mode, real) {
  const out = globeCountriesFor(mode, real);
  return { ...out, markerCountries: out.countries.filter((c) => c.userCount >= 1) };
}

function globeCountriesFor(mode, real) {
  const countries = Array.isArray(real?.countries) ? real.countries : [];
  if (mode === "empty") {
    return { ...real, countries: countries.map((c) => ({ ...c, avgRating: null, avgWinRate: null, mostPlayedMode: null, userCount: 0 })) };
  }
  if (mode === "one") {
    return {
      ...real,
      countries: countries.map((c) =>
        c.country === LONGEST_COUNTRY
          ? { ...c, avgRating: 816, avgWinRate: 100, mostPlayedMode: 15, userCount: 1 }
          : { ...c, avgRating: null, avgWinRate: null, mostPlayedMode: null, userCount: 0 }
      ),
    };
  }
  return {
    ...real,
    countries: countries.map((c, i) => {
      if (c.country === LONGEST_COUNTRY) return { ...c, avgRating: 3104, avgWinRate: 100, mostPlayedMode: 60, userCount: 1 };
      if (i % 5 === 0) return { ...c, avgRating: null, avgWinRate: null, mostPlayedMode: null, userCount: 0 };
      return {
        ...c,
        avgRating: 400 + ((i * 137) % 2700),
        avgWinRate: (i * 17) % 101,
        mostPlayedMode: [15, 30, 60][i % 3],
        userCount: i === 1 ? 128402 : (i * 97) % 1300,
      };
    }),
  };
}

function platformStatsFor(mode, real) {
  if (mode === "empty") return { ...real, gamesPlayed: 0, players: 0, totalGames: 0, totalPlayers: 0, racesPlayed: 0 };
  if (mode === "one") return { ...real, gamesPlayed: 1, players: 1, totalGames: 1, totalPlayers: 1, racesPlayed: 1 };
  const out = { ...real };
  for (const key of Object.keys(out)) {
    if (typeof out[key] === "number") out[key] = 12845019;
  }
  return out;
}

const ROUTES = [
  [/^\/api\/users\/me\/notifications/, (m) => notificationsFor(m)],
  [/^\/api\/users\/me\/friends$/, (m) => friendsFor(m)],
  [/^\/api\/users\/me\/friend-requests$/, (m) => friendRequestsFor(m)],
  [/^\/api\/users\/me\/room-invites$/, (m) => roomInvitesFor(m)],
  [/^\/api\/users\/me\/search/, (m) => searchFor(m)],
  [/^\/api\/users\/leaderboard\/top/, (m) => leaderboardFor(m)],
  [/^\/api\/users\/globe\/country-ratings/, globeFor],
  [/^\/api\/users\/username\/available/, null],
  [/^\/api\/users\/[^/]+\/stats$/, statsFor],
  [/^\/api\/users\/[^/]+\/activity/, activityFor],
  [/^\/api\/users\/[^/]+\/rating-trend/, ratingTrendFor],
  [/^\/api\/users\/[^/]+\/location$/, (m, real) => ({ ...real, country: m === "worst" ? LONGEST_COUNTRY : m === "one" ? "Chad" : null })],
  [/^\/api\/users\/[^/]+$/, userDetailFor],
  [/^\/api\/stats$/, platformStatsFor],
];

// Swap a GET response for the fixture of the active mode.
export function applyDataFixture(path, method, data) {
  if (method !== "GET") return data;
  const mode = getFixtureMode();
  if (mode === "demo") return data;
  for (const [pattern, build] of ROUTES) {
    if (pattern.test(path)) return build ? build(mode, data) : data;
  }
  return data;
}

// Room websocket messages: fill the lobby with worst-case members and team
// names, and pad results with the same people. Our own row is left alone so
// leader / ready logic keeps working.
export function applyRoomMessageFixture(message) {
  const mode = getFixtureMode();
  if (mode !== "worst" || !message || typeof message !== "object") return message;

  if (message.type === "ROOM_STATE" && Array.isArray(message.members)) {
    const cap = Number(message.settings?.maxPlayers) || 8;
    const extra = Math.max(0, cap - message.members.length);
    const teams = Array.isArray(message.teams) ? message.teams : [];
    const fakes = Array.from({ length: extra }, (_, i) => {
      const u = worstUser(i);
      return {
        id: u.id,
        username: u.username,
        rating: u.rating,
        ready: i % 2 === 0,
        isLeader: false,
        teamId: teams.length ? teams[i % teams.length].id : null,
        connected: i % 4 !== 3,
      };
    });
    return {
      ...message,
      members: [...message.members, ...fakes],
      readyCount: (message.readyCount || 0) + fakes.filter((f) => f.ready).length,
      teams: teams.map((t, i) => {
        const name = WORST_TEAM_NAMES[i % WORST_TEAM_NAMES.length];
        return {
          ...t,
          name,
          label: name,
          memberIds: [...(t.memberIds || []), ...fakes.filter((f) => f.teamId === t.id).map((f) => f.id)],
        };
      }),
    };
  }

  if (message.type === "ROOM_GAME_END" && message.results && Array.isArray(message.results.rankings)) {
    const fakes = Array.from({ length: 7 }, (_, i) => {
      const u = worstUser(i);
      return { playerId: u.id, username: u.username, score: [1284, 0, 99, 1000, 7, 412, 3][i], correctChars: [6420, 0, 495, 5000, 35, 2060, 15][i], teamId: null, progress: i };
    });
    const rankings = [...message.results.rankings, ...fakes].sort((a, b) => b.score - a.score);
    return { ...message, results: { ...message.results, rankings } };
  }

  return message;
}
