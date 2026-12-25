import { apiFetch } from "@/lib/api-client";

// Your one try of the day, kept in the browser until the server has it: a reload or a lost connection costs nothing.
// { day, endsAt (by our own clock), keys, misses, over }

const keyOf = (uid, device) => `typiks:daily:${uid}:${device}`;

export function loadTry(uid, device) {
  try {
    return JSON.parse(localStorage.getItem(keyOf(uid, device)));
  } catch {
    return null;
  }
}

export function keepTry(uid, device, attempt) {
  try {
    localStorage.setItem(keyOf(uid, device), JSON.stringify(attempt));
  } catch {
    // a browser that keeps nothing can still race, only not reload
  }
}

/** Hands in a try that is over, also one whose page was closed halfway. Throws when the server cannot be reached; then it is still here for next time. */
export async function handIn(user, device) {
  const attempt = loadTry(user.uid, device);
  if (!attempt || (!attempt.over && Date.now() < attempt.endsAt)) return;
  try {
    const { day, keys, misses } = attempt;
    await apiFetch(user, { path: "/api/daily/finish", method: "POST", body: { device, day, keys, misses } });
  } catch (error) {
    if (![400, 410].includes(error.status)) throw error; // those two will never be taken
  }
  localStorage.removeItem(keyOf(user.uid, device));
}

