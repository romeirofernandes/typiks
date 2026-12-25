import { wpmOf } from "@shared/race.js";
import { TEAMS } from "./teams";

/** How a friends' race ended: the teams when there were any, then everyone. */
export function RaceOrder({ result, me }) {
  const speed = (letters) => `${Math.round(wpmOf(letters, result.seconds * 1000))} wpm`;
  return (
    <div className="race-order">
      {result.teams ? (
        <ol aria-label="Teams">
          {result.teams.map(({ team, letters }, i) => <li key={team} style={{ "--team": TEAMS[team].color }}><b>{i + 1}</b><i /><span>{TEAMS[team].name}</span><em>{speed(letters)} each</em></li>)}
        </ol>
      ) : null}
      <ol aria-label="Everyone">
        {result.order.map(({ id, username, team, letters, left }, i) => (
          <li key={id} data-me={id === me || undefined} style={team === null ? undefined : { "--team": TEAMS[team].color }}>
            <b>{i + 1}</b>{team === null ? null : <i />}<span>{username}</span><em>{left ? "Left" : speed(letters)}</em>
          </li>
        ))}
      </ol>
    </div>
  );
}
