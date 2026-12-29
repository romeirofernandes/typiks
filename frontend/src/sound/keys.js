import { audioOutput, getAudioContext, retainAudioContext } from "@/lib/audio-context";

// A real keyboard, recorded key by key. Each key is [start, down, up] in ms: the press, then the release right after it.
const KEYS = {
  Escape: [40, 115, 94],
  F1: [279, 104, 85],
  F2: [498, 99, 81],
  F3: [708, 103, 84],
  F4: [925, 100, 83],
  F5: [1138, 96, 78],
  F6: [1342, 103, 84],
  F7: [1559, 110, 90],
  F8: [1789, 103, 84],
  F9: [2006, 109, 89],
  F10: [2234, 105, 86],
  F11: [2455, 97, 80],
  F12: [2662, 98, 80],
  F13: [279, 104, 85],
  Delete: [2870, 100, 81],
  F14: [498, 99, 81],
  Backquote: [40, 115, 94],
  Digit1: [3081, 109, 90],
  Digit2: [3310, 102, 83],
  Digit3: [3525, 103, 84],
  Digit4: [3742, 107, 87],
  Digit5: [3966, 108, 88],
  Digit6: [4192, 107, 87],
  Digit7: [4416, 99, 81],
  Digit8: [4626, 103, 85],
  Digit9: [4844, 110, 90],
  Digit0: [5074, 108, 89],
  Minus: [5301, 107, 87],
  Equal: [5525, 105, 86],
  Backspace: [5746, 101, 83],
  PageUp: [5960, 108, 88],
  Tab: [6186, 97, 79],
  KeyQ: [6392, 83, 67],
  KeyW: [6572, 97, 79],
  KeyE: [6778, 105, 85],
  KeyR: [6998, 102, 83],
  KeyT: [7213, 108, 88],
  KeyY: [7439, 95, 78],
  KeyU: [7642, 105, 85],
  KeyI: [7862, 110, 90],
  KeyO: [8092, 98, 80],
  KeyP: [8300, 108, 89],
  BracketLeft: [8527, 94, 77],
  BracketRight: [8728, 96, 79],
  Backslash: [8933, 97, 79],
  PageDown: [9139, 93, 76],
  CapsLock: [9338, 100, 81],
  KeyA: [9549, 109, 89],
  KeyS: [9777, 98, 80],
  KeyD: [9985, 103, 84],
  KeyF: [10202, 98, 81],
  KeyG: [10411, 102, 83],
  KeyH: [10626, 106, 86],
  KeyJ: [10848, 103, 85],
  KeyK: [11066, 102, 83],
  KeyL: [11281, 101, 82],
  Semicolon: [11494, 100, 82],
  Quote: [11706, 99, 81],
  Enter: [11916, 100, 81],
  Home: [12127, 102, 83],
  ShiftLeft: [12342, 99, 81],
  KeyZ: [12552, 92, 75],
  KeyX: [12749, 101, 83],
  KeyC: [12963, 112, 92],
  KeyV: [12963, 112, 92],
  KeyB: [13197, 98, 81],
  KeyN: [13406, 112, 91],
  KeyM: [13639, 101, 83],
  Comma: [13853, 117, 95],
  Period: [14095, 97, 79],
  Slash: [14301, 96, 79],
  ShiftRight: [12342, 99, 81],
  ArrowUp: [14506, 96, 78],
  End: [14710, 83, 68],
  ControlLeft: [14891, 92, 76],
  AltLeft: [15089, 96, 79],
  MetaLeft: [15089, 96, 79],
  Space: [15294, 100, 82],
  MetaRight: [15506, 97, 80],
  Fn: [14891, 92, 76],
  ControlRight: [14891, 92, 76],
  ArrowLeft: [15713, 90, 73],
  ArrowDown: [15906, 94, 76],
  ArrowRight: [16106, 88, 72],
  AltRight: [16296, 90, 74],
};

let buffer = null;
let loading = false;

let waking = false;
const GESTURES = ["pointerdown", "pointerup", "keydown"]; // a finger only counts once it is lifted

/**
 * Bluetooth headphones take half a second to wake up, and everything played before that is lost. So the speakers are
 * opened before the first key: right away where the browser allows it, else at the first click or key of any kind.
 */
function wakeSpeakers() {
  if (waking) return;
  waking = true;
  retainAudioContext(); // kept for the rest of the visit: opening it again would swallow the first click
  const open = () => {
    if (getAudioContext()?.state === "running") GESTURES.forEach((name) => window.removeEventListener(name, open, true));
  };
  GESTURES.forEach((name) => window.addEventListener(name, open, true));
  queueMicrotask(open); // by then it is known whether you turned the sound off
}

/** Fetch and decode ahead of time, so the first key already clicks. Sound is optional: if it fails, the page is just quiet. */
export async function loadKeySounds() {
  if (loading || typeof OfflineAudioContext === "undefined") return;
  loading = true;
  wakeSpeakers();
  try {
    const response = await fetch("/sounds/keys.mp3");
    if (!response.ok) throw new Error(`keys.mp3 ${response.status}`);
    // an offline context decodes without asking for the speakers before anyone pressed anything
    buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
  } catch {
    loading = false;
  }
}

function play(context, start, length) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(audioOutput(context));
  source.start(0, start / 1000, length / 1000);
}

function sound(start, length) {
  if (!buffer) return;
  const context = getAudioContext(); // null while sound is off
  if (!context) return;
  if (context.state === "running") return play(context, start, length);
  // browsers only let sound start from a real key or tap
  const asked = performance.now();
  context.resume().then(() => {
    // a click that comes late is worse than none
    if (performance.now() - asked < 120) play(context, start, length);
  }, () => {});
}

/** `code` is a KeyboardEvent code, like "KeyA" or "Space". */
export function keyDown(code) {
  const key = KEYS[code];
  if (key) sound(key[0], key[1]);
}

export function keyUp(code) {
  const key = KEYS[code];
  if (key) sound(key[0] + key[1], key[2]);
}

export const codeOf = (char) => (char === " " ? "Space" : `Key${char.toUpperCase()}`);
