/** `console.warn` in development only. */
export function devWarn(...args) {
  if (import.meta.env.DEV) console.warn(...args);
}
