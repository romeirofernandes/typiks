let loading = null;

/** Firebase, once it is here. It is a big file and no page has to wait for it to be drawn. */
export const firebase = () => (loading ??= import("@/firebase").catch((error) => {
  loading = null; // the next one to ask tries again
  throw error;
}));

const KEY = "typiks:player";
const LAST = "typiks:last:";

/** Who was signed in here last time: { uid, guest }, or null. */
export function lastPlayer() {
  try {
    const player = JSON.parse(localStorage.getItem(KEY));
    return typeof player?.uid === "string" ? player : null;
  } catch {
    return null;
  }
}

export function rememberPlayer(player) {
  try {
    // someone else, or nobody: what was kept for the last one goes
    if (player?.uid !== lastPlayer()?.uid) Object.keys(localStorage).filter((key) => key === KEY || key.startsWith(LAST) || key.startsWith("typiks:me:")).forEach((key) => localStorage.removeItem(key));
    if (player) localStorage.setItem(KEY, JSON.stringify(player));
  } catch {
    // private windows can refuse; then every visit starts empty
  }
}

/** How fast somebody typed on the landing, so that their very first race can be against someone like them. */
const TRIED = "typiks:tried";
export function rememberSpeed(wpm) {
  try { sessionStorage.setItem(TRIED, String(Math.round(wpm))); } catch { /* see above */ }
}
export function triedSpeed() {
  try { return Number(sessionStorage.getItem(TRIED)) || undefined; } catch { return undefined; }
}

/** The friends' room you were in last, to go back to: { code, device }. Null forgets it. */
export const rememberRoom = (room) => keep("room", room);
export const lastRoom = () => lastTime("room") ?? null;

/** What the server said last time, to have something on the page while it is asked again. Gone when you sign out. */
export function lastTime(name) {
  try {
    return JSON.parse(localStorage.getItem(LAST + name)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps `data` for the next visit and gives it back. */
export function keep(name, data) {
  try {
    localStorage.setItem(LAST + name, JSON.stringify(data));
  } catch {
    // see above
  }
  return data;
}
