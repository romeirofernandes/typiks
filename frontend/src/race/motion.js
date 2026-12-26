const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const isCalm = () => calm.matches;

/** How far to go this frame toward a target, the same on 60 and 144 Hz screens. */
export const toward = (rate, dt) => (calm.matches ? 1 : 1 - Math.exp(-rate * dt));

/** Your own caret: there before you feel it, soft enough that the eye can follow. */
export const MINE = 28;
/** The line sliding under your eyes. Slower than the caret, or every key would be a jolt. */
export const TAPE = 15;
/** The rival's news comes in small bundles; this turns them back into typing. */
export const THEIRS = 11;
