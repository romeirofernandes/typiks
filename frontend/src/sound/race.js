import { audioOutput, getAudioContext } from "@/lib/audio-context";

// A small mallet, made here instead of downloaded: it has to land on the key press, at any pitch.
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: any two of these sound good together
const ROOT = 293.66; // D4
const pitch = (step) => ROOT * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12);

function strike(frequency, { level = 0.12, length = 0.5, after = 0, type = "sine", to } = {}) {
  const context = getAudioContext();
  // a note that would come late is not played at all
  if (!context || context.state !== "running") return;
  const start = context.currentTime + after;
  const out = context.createGain();
  out.connect(audioOutput(context));
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(level, start + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0001, start + length);
  // the note, and the tap of the mallet on top of it
  for (const [ratio, share, ends] of [[1, 1, length], [3.98, 0.28, length * 0.25]]) {
    const voice = context.createOscillator();
    const gain = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency * ratio, start);
    if (to) voice.frequency.exponentialRampToValueAtTime(to * ratio, start + ends);
    gain.gain.setValueAtTime(share, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + ends);
    voice.connect(gain).connect(out);
    voice.start(start);
    voice.stop(start + ends);
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
      if (ratio === 1) out.disconnect();
    };
  }
}

/** A clean word. Each one in a row is a step higher; from the top it keeps circling up there. */
export function streakNote(streak) {
  const step = streak <= 13 ? streak - 1 : 9 + ((streak - 14) % 5);
  strike(pitch(step), { level: 0.1 });
}

export const missSound = () => strike(110, { level: 0.14, length: 0.13, type: "triangle", to: 62 });
export const countSound = () => strike(pitch(0) / 2, { level: 0.2, length: 0.28 });
export const goSound = () => { strike(pitch(5), { level: 0.18, length: 0.7 }); strike(pitch(3), { level: 0.12, length: 0.7 }); };
export const lastSecondsSound = () => strike(pitch(7), { level: 0.05, length: 0.12 });
export const passSound = () => { strike(pitch(5), { level: 0.07, length: 0.2 }); strike(pitch(8), { level: 0.07, length: 0.3, after: 0.06 }); };
export const passedSound = () => { strike(pitch(4) / 2, { level: 0.09, length: 0.2 }); strike(pitch(2) / 2, { level: 0.09, length: 0.3, after: 0.07 }); };
export const winSound = () => [0, 2, 3, 5, 7, 10].forEach((step, i) => strike(pitch(step), { level: 0.13, length: 0.9, after: i * 0.075 }));
export const loseSound = () => [4, 2, 0].forEach((step, i) => strike(pitch(step) / 2, { level: 0.13, length: 0.7, after: i * 0.16 }));
