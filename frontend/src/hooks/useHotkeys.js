import { useEffect } from "react";

const FIELD = "input:not([tabindex='-1']), textarea, [contenteditable='true']";
const STILL_TYPING_MS = 500; // after a race the fingers go on for a moment

/** What a <Key> presses: the button or link around it, or what is inside its `data-hot` wrapper. */
function press(key) {
  const button = key.closest("a, button");
  if (button) return button.click();
  const holder = key.closest("[data-hot]");
  const group = holder.closest("[role='radiogroup']") ?? holder.querySelector("[role='radiogroup']"); // the wrapper itself, or the first one in it
  const options = [...(group?.querySelectorAll("[role='radio']") ?? [])];
  if (options.length) {
    const next = options[(options.findIndex((option) => option.ariaChecked === "true") + 1) % options.length];
    return next.click();
  }
  const flip = holder.querySelector("[role='switch']");
  if (flip) return flip.click();
  return holder.querySelector("input, [role='slider']")?.focus();
}

const usable = (key) => {
  const target = key.closest("a, button, [data-hot]");
  return target && !target.disabled && target.getClientRects().length > 0 && !target.closest("[inert], [data-settling]");
};

/** Only what is on top listens: a dialog, else the race, else the page. */
function onTop() {
  return [...document.querySelectorAll("[role='dialog']")].at(-1) ?? document.querySelector(".race, .race-message") ?? document;
}

function moveRow(scope, target, step) {
  const rows = [...scope.querySelectorAll("[data-row]")];
  if (!rows.length) {
    const list = scope.querySelector("[data-scroll]");
    list?.scrollBy({ top: step * 120 });
    return Boolean(list);
  }
  const at = rows.indexOf(target.closest("[data-row]"));
  rows[at === -1 ? (step > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, at + step))].focus();
  return true;
}

/** Every button on the site can be pressed with the key written on it. Arrows go through people in a list. */
export function useHotkeys() {
  useEffect(() => {
    let last = -Infinity;
    const onKey = (event) => {
      const pause = event.timeStamp - last;
      last = event.timeStamp;
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      const target = event.target instanceof Element ? event.target : document.body;
      const field = target.closest(FIELD);
      if (field) {
        if (event.key === "Escape") field.blur(); // back to where the keys are shortcuts
        return;
      }
      if ((event.key === "Enter" || event.key === " ") && target.closest("a, button")) return;
      const scope = onTop();
      const sideways = target.closest("[data-row]") ? { ArrowRight: 1, ArrowLeft: -1 } : {};
      const step = { ArrowDown: 1, ArrowUp: -1, ...sideways }[event.key];
      if (step && !target.closest("[role='radiogroup'], [role='slider']") && moveRow(scope, target, step)) return event.preventDefault();
      const letter = /^[a-z]$/i.test(event.key);
      if (letter && scope !== document && scope.matches(".race") && pause < STILL_TYPING_MS) return;

      const wanted = event.key.toLowerCase();
      const row = target.closest("[data-row]");
      const keys = [...(row?.querySelectorAll("[data-hotkey]") ?? []), ...scope.querySelectorAll("[data-hotkey]")];
      const key = keys.find((node) => node.dataset.hotkey.toLowerCase() === wanted && usable(node));
      if (!key) return;
      event.preventDefault();
      press(key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
