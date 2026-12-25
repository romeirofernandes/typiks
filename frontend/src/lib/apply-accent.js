import { ACCENTS } from "@/lib/accents";
import { getPreferences, subscribeToPreferences } from "@/lib/player-preferences";

/** The mark from components/brand/logo, for the tab. A tab cannot read the page's variables, so the color is written in. */
const iconIn = (color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5.5" fill="color-mix(in oklab, ${color} 58%, black)"/><rect x="4.25" y="2.75" width="15.5" height="14.5" rx="3.75" fill="color-mix(in oklab, ${color} 88%, white)"/></svg>`)}`;

/** A new link every time: browsers do not all look again when only the address of the old one changes. */
function wearIcon(color) {
  const icon = Object.assign(document.createElement("link"), { rel: "icon", type: "image/svg+xml", href: iconIn(color) });
  document.querySelectorAll("link[rel='icon']").forEach((old) => old.remove());
  document.head.append(icon);
}

/** Puts your colour on the page before anything is drawn, and again whenever you pick another. */
let worn = null;
function apply() {
  const { color, on } = ACCENTS[getPreferences().accent];
  const { style } = document.documentElement;
  if (color === worn) return; // every preference comes through here, not only the color
  worn = color;
  wearIcon(color);
  style.setProperty("--primary", color);
  style.setProperty("--primary-foreground", on);
}
apply();
subscribeToPreferences(apply);
