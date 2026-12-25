/** What is missing before a room can race, or null when nothing is. */
export function whyNot({ members, settings }) {
  const here = members.filter(({ away }) => !away);
  if (here.length < 2) return "You need at least one more person";
  if (settings.teams && new Set(here.map(({ team }) => team)).size < 2) return "You need people in at least two teams";
  return null;
}
