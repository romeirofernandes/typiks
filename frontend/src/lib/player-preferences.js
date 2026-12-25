import { DEFAULT_ACCENT, isAccent } from "@/lib/accents";
import { DEFAULT_LOOK, isLook } from "@/race/looks";

const STORAGE_KEY = "typiks:player-preferences";
const DEFAULTS = { raceLook: DEFAULT_LOOK, accent: DEFAULT_ACCENT, sound: true, volume: 1 };

/** Whatever was stored, by whichever version of the site, made into something we can use. */
function clean(stored) {
  const { raceLook, accent, sound, volume } = stored ?? {};
  return {
    raceLook: isLook(raceLook) ? raceLook : DEFAULTS.raceLook,
    accent: isAccent(accent) ? accent : DEFAULTS.accent,
    sound: typeof sound === "boolean" ? sound : DEFAULTS.sound,
    volume: volume >= 0 && volume <= 1 ? volume : DEFAULTS.volume,
  };
}

const listeners = new Set();
let current = null;

/** What you chose on this device: { raceLook, accent, sound, volume }. */
export function getPreferences() {
  if (!current) {
    try {
      current = clean(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    } catch {
      current = DEFAULTS;
    }
  }
  return current;
}

export function setPreferences(change) {
  current = clean({ ...getPreferences(), ...change });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // private windows can refuse; then it holds until the page is closed
  }
  listeners.forEach((listener) => listener());
}

// another tab changed something
function onStorage({ key }) {
  if (key !== STORAGE_KEY && key !== null) return;
  current = null;
  listeners.forEach((listener) => listener());
}

export function subscribeToPreferences(listener) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}
