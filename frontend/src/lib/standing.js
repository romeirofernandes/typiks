const DAY = 24 * 60 * 60 * 1000;
const dayOf = (at) => new Date(at).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" });

/** Whether they may race. `standing` is null for everyone who was never caught cheating. */
export const isBanned = (standing) => Boolean(standing?.until && standing.until > Date.now());

/** What being caught means for you now: { strikes, until, forever }. */
export function verdictOf(standing) {
  if (!standing) return "";
  const { strikes, until, forever } = standing;
  if (forever) return "You are banned from ranked and daily races.";
  if (isBanned(standing)) return `You are banned from ranked and daily races until ${dayOf(until)}.`;
  if (strikes === 1) return "This is a warning. The third time, you are banned for a week.";
  if (strikes === 2) return "This is your last warning. Next time, you are banned for a week.";
  return "Next time, you are banned for good.";
}

/** The same for a page that is not the race itself: a ban for as long as it lasts, a warning for a day. */
export function reminderOf(standing) {
  if (isBanned(standing)) return verdictOf(standing);
  return standing && Date.now() - standing.at < DAY ? `Your last race did not look like a person typing. ${verdictOf(standing)}` : null;
}
