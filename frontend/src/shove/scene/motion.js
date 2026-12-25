export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Frame-rate independent ease toward a target. */
export const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
export const smooth = (p) => p * p * (3 - 2 * p);
