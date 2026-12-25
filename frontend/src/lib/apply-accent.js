import { ACCENTS } from "@/lib/accents";
import { getPreferences, subscribeToPreferences } from "@/lib/player-preferences";

/** Puts your colour on the page before anything is drawn, and again whenever you pick another. */
function apply() {
  const { color, on } = ACCENTS[getPreferences().accent];
  const { style } = document.documentElement;
  style.setProperty("--primary", color);
  style.setProperty("--primary-foreground", on);
}
apply();
subscribeToPreferences(apply);
