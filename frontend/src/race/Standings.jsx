import { useEffect, useRef } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { TEAMS } from "./teams";

const EVERY_MS = 150;
const REACH = 40; // letters behind the front that fit on the line

/** Where everyone is when there are more than two of you: one line, the front on the right. */
export function Standings({ race, racers, me }) {
  const root = useRef(null);
  useEffect(() => {
    const spots = [...root.current.children];
    const update = () => {
      const counts = racers.map(({ id }) => (id === me ? race.me.count : race.rival.people.get(id)?.count ?? 0));
      const front = Math.max(...counts);
      spots.forEach((spot, i) => { spot.style.setProperty("--at", 100 - (Math.min(REACH, front - counts[i]) / REACH) * 100); });
    };
    update();
    const timer = setInterval(update, EVERY_MS);
    return () => clearInterval(timer);
  }, [race, racers, me]);

  return (
    <div className="race-standings" ref={root} aria-hidden="true">
      {racers.map(({ id, username, team }) => (
        <span key={id} data-me={id === me || undefined} style={team === null ? undefined : { "--team": TEAMS[team].color }}>
          <UserAvatar username={username} size="sm" />
        </span>
      ))}
    </div>
  );
}
