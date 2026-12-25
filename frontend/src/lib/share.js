import { siteUrl } from "@/lib/links";
import { makePoster } from "@/lib/poster";

const onPhone = () => Boolean(navigator.share) && window.matchMedia("(pointer: coarse)").matches;

/** The phone's own share sheet. Resolves to "shared", to null when they closed it, and to undefined when it would not open. */
async function sheet(data) {
  if (!onPhone() || (data.files && !navigator.canShare?.(data))) return undefined;
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    if (error.name === "AbortError") return null;
    return undefined;
  }
}

/** Sends a link, or copies it with its sentence. For a CopyButton. */
async function shareLink(text, path) {
  const url = `${siteUrl()}${path}`;
  const shared = await sheet({ text, url });
  if (shared !== undefined) return shared;
  await navigator.clipboard.writeText(`${text}\n${url}`);
  return "copied";
}

/** Sends a poster, or puts the picture itself on the clipboard. For a CopyButton. */
export async function sharePoster(about) {
  if (onPhone()) {
    const file = new File([await makePoster(about)], "typiks.png", { type: "image/png" });
    const shared = await sheet({ files: [file] });
    if (shared !== undefined) return shared;
  }
  // the promise goes in as it is: Safari only lets you copy in the same moment as the press
  await navigator.clipboard.write([new ClipboardItem({ "image/png": makePoster(about) })]);
  return "copied";
}

export const shareChallenge = (runId, wpm) => shareLink(`I typed ${Math.round(wpm)} words a minute. Beat me.`, `/c/${runId}`);

export const shareRoom = (code) => shareLink("Race me on typiks.", `/join/${code}`);

const dayOf = (day) => new Date(day).toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" });

export function shareDaily({ day, wpm, place, total, streak }) {
  const lines = [`typiks daily, ${dayOf(day)}`, `${Math.round(wpm)} words a minute, number ${place} of ${total}`];
  if (streak > 1) lines.push(`${streak} days in a row`);
  return shareLink(lines.join("\n"), "/daily");
}

/** What goes on the poster of a race you just ran. */
export function racePoster({ race, name, rival }) {
  const { me, durationMs, outcome } = race;
  const gap = race.rival ? Math.abs(me.count - race.rival.count) : 0;
  const by = gap ? ` by ${gap} ${gap === 1 ? "letter" : "letters"}` : "";
  let headline = `${durationMs / 1000} seconds, flat out`;
  if (rival && outcome > 0) headline = `Beat ${rival}${by}`;
  else if (rival && outcome === 0) headline = `Dead even with ${rival}`;
  else if (rival) headline = `Lost to ${rival}${by}`;
  return {
    name,
    wpm: me.wpm(durationMs),
    headline,
    stats: [["Accuracy", `${Math.round(me.accuracy)}%`], ["Clean words in a row", String(me.bestStreak)]],
    race: rival && { rival, mine: me.count, theirs: race.rival.count },
  };
}

/** The poster you get for today's race, before there is anything on it. */
export const emptyPoster = ({ name, board: { day, total } }) => ({
  name,
  wpm: null,
  headline: "Your speed goes here",
  stats: [["Daily race", dayOf(day)], ["Raced so far", String(total)]],
});

export function dailyPoster({ name, board, wpm }) {
  const { day, me, total, streak } = board;
  const stats = [["Daily race", dayOf(day)]];
  const accuracy = board.top.find(({ username }) => username === name)?.accuracy;
  if (accuracy) stats.push(["Accuracy", `${Math.round(accuracy)}%`]);
  if (streak > 1) stats.push(["In a row", `${streak} days`]);
  return { name, wpm, headline: `Number ${me.place} of ${total} today`, stats };
}
