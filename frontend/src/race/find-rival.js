import { RANKED_SECONDS, newSeed, textFor } from "@shared/race.js";
import { WORDS_VERSION } from "@shared/race-words.js";
import { apiFetch } from "@/lib/api-client";
import { triedSpeed } from "@/lib/session";
import { pacerKeys } from "./typist";

/** Where to start with someone whose speed we do not know yet. */
export const USUAL_WPM = { keys: 45, thumbs: 32 };

/**
 * Someone to race when nobody is here: a real race somebody about as fast already ran, or else the computer.
 * Always resolves. { kind: "recorded" | "pacer", name, seed, keys }
 */
export async function findRival({ user, device, speed }) {
  const wpm = speed ?? triedSpeed() ?? USUAL_WPM[device];
  try {
    const { data: { run } } = await apiFetch(user, `/api/runs/ghost?device=${device}&wpm=${Math.round(wpm)}&words=${WORDS_VERSION}`);
    if (run) return { kind: "recorded", name: run.username, seed: run.seed, keys: run.keys };
  } catch {
    // no connection, or a server having a bad day: the computer needs neither
  }
  const seed = newSeed();
  return { kind: "pacer", name: "Pacer", seed, keys: pacerKeys(textFor(seed, RANKED_SECONDS), wpm, RANKED_SECONDS * 1000) };
}
