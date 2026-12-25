export const meKeys = {
  all: ["me"],
  racer: (uid, device) => [...meKeys.all, "racer", uid, device],
  history: (uid, device) => [...meKeys.all, "history", uid, device],
  social: () => [...meKeys.all, "social"], // changes when a friend does something
  friends: (uid) => [...meKeys.social(), "friends", uid],
  waiting: (uid) => [...meKeys.social(), "waiting", uid],
};

export const peopleKeys = {
  search: (uid, name) => ["people", uid, name],
};

export const leaderboardKeys = {
  all: ["leaderboard"],
  device: (device) => [...leaderboardKeys.all, device],
};

export const dailyKeys = {
  all: ["daily"],
  board: (uid, device) => [...dailyKeys.all, uid, device],
};

export const runKeys = {
  detail: (id) => ["runs", id],
};

export const roomKeys = {
  status: (code) => ["rooms", code],
};
