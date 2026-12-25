const NAMES = { Escape: "Esc" };

/**
 * The key that presses the button it sits in. Seeing it and having it work are the same thing: useHotkeys looks for
 * these on the page. Around something that is not a button, put `data-hot` on the wrapper.
 */
export function Key({ k, hidden }) {
  return <kbd aria-hidden="true" data-hotkey={k} hidden={hidden}>{NAMES[k] ?? k}</kbd>;
}
