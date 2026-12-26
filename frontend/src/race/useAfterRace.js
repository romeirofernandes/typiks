import { useEffect, useRef, useState } from "react";
import { useDevice } from "@/hooks/useDevice";

/** Fingers are still going when the clock runs out. Nothing can be pressed until they rest, or until this has gone on long enough. */
const REST_MS = 700;
const AT_MOST_MS = 1500;
const ARMED_MS = 2500;

/**
 * For whatever holds the buttons that show up after a race. On a phone they are where the keyboard just was, so there a
 * button takes two taps: the first one only says "Tap again". Copying or sending something is harmless and takes one, and so does the cross, which is nowhere near.
 */
export function useAfterRace() {
  const thumbs = useDevice() === "thumbs";
  const [settling, setSettling] = useState(true);
  const armed = useRef(null);

  useEffect(() => {
    const done = () => setSettling(false);
    let rest = setTimeout(done, REST_MS);
    const most = setTimeout(done, AT_MOST_MS);
    const again = () => {
      clearTimeout(rest);
      rest = setTimeout(done, REST_MS);
    };
    window.addEventListener("pointerdown", again, true);
    return () => {
      clearTimeout(rest);
      clearTimeout(most);
      window.removeEventListener("pointerdown", again, true);
    };
  }, []);

  const disarm = () => {
    if (!armed.current) return;
    clearTimeout(armed.current.timer);
    delete armed.current.button.dataset.armed;
    armed.current.button.removeAttribute("aria-label");
    armed.current = null;
  };
  useEffect(() => disarm, []);

  const onClickCapture = (event) => {
    const button = event.target.closest("a, button");
    if (!thumbs || !button || !event.currentTarget.contains(button)) return; // a dialog opened from here is somewhere else on the page
    const stop = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (settling) return stop();
    if (button.matches(".copy-btn, .race-close")) return;
    const second = armed.current?.button === button;
    disarm();
    if (second) return;
    stop();
    button.dataset.armed = "";
    button.setAttribute("aria-label", "Tap again");
    armed.current = { button, timer: setTimeout(disarm, ARMED_MS) };
  };
  return { "data-settling": settling || undefined, onClickCapture };
}
