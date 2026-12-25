import { inject } from "@vercel/analytics";

/** Counts visits without room codes, race ids or anything private that is in an address. */
export function cleanUrl(address) {
  const url = new URL(address);
  url.pathname = url.pathname.replace(/^\/(room|join|c)\/.+/, "/$1/[id]").replace(/^\/race\/(?!solo$|daily$).+/, "/race/[id]");
  [...url.searchParams.keys()].forEach((name) => name.startsWith("utm_") || url.searchParams.delete(name));
  url.hash = "";
  return url.href;
}

inject({ mode: "production", beforeSend: (event) => ({ ...event, url: cleanUrl(event.url) }) });
