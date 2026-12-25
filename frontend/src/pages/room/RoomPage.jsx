import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Image01Icon } from "hugeicons-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { cleanRoomCode } from "@/lib/links";
import { lastRoom, rememberRoom } from "@/lib/session";
import { racePoster, sharePoster } from "@/lib/share";
import { RaceMessage } from "@/pages/play/RaceMessage";
import { RaceOrder } from "@/race/RaceOrder";
import { RaceResult } from "@/race/RaceResult";
import { RaceScreen } from "@/race/RaceScreen";
import { RoomLink } from "@/race/room-link";
import { Standings } from "@/race/Standings";
import { TEAMS } from "@/race/teams";
import { Lobby } from "./Lobby";
import { whyNot } from "./why-not";

const STOPPED = {
  no_room: ["This room is gone", "Rooms close when nobody has been in them for ten minutes."],
  full: ["This room is full", "Eight people is the most that fit."],
  signed_out: ["Your sign-in has run out"],
  no_profile: ["We could not find your profile", "Sign out and in again."],
  elsewhere: ["You are in this room in another tab"],
  outdated: ["typiks was just updated", "Reload to go on."],
};

function titleFor({ order, teams }, outcome, me) {
  if (teams) {
    if (outcome === 0) return "Dead even";
    return `Team ${TEAMS[teams[0].team].name} wins`;
  }
  const place = order.findIndex(({ id }) => id === me) + 1;
  if (place === 1) return "You won";
  return order.length === 2 ? `${order[0].username} won` : `You came number ${place} of ${order.length}`;
}

function RoomRace({ race, link, online, room, result }) {
  const { me, hostId } = room;
  // while it is on the room lists who is racing, and afterwards how they did
  const racers = room.race?.racers ?? result.order;
  const [frontId, setFrontId] = useState(race.rival.front);
  useEffect(() => {
    const look = () => setFrontId(race.rival.front);
    look();
    const timer = setInterval(look, 200);
    return () => clearInterval(timer);
  }, [race]);

  const nameOf = (id) => racers.find((racer) => racer.id === id)?.username;
  const rival = { name: nameOf(race.rival.people.has(frontId) ? frontId : race.rival.front), note: racers.length > 2 ? "Your closest rival" : null };
  const back = useCallback(() => link.clearRace(), [link]);
  const host = me === hostId;
  const problem = whyNot(room);
  return (
    <RaceScreen
      race={race}
      me={{ name: nameOf(me) }}
      rival={rival}
      notice={room.phase === "countdown" && !online ? "Reconnecting. Keep typing, it all counts." : null}
      result={result ? (
        <RaceResult
          race={race}
          title={titleFor(result, race.outcome, me)}
          board={<RaceOrder result={result} me={me} />}
          line={host ? problem : "The host can start the next one"}
          next={host && !problem ? { label: "Race again", onClick: () => link.start() } : { label: "Back to the room", onClick: back }}
          onLeave={back}
        >
          <CopyButton what="image" k="C" icon={<Image01Icon size={18} />} run={() => sharePoster({ ...racePoster({ race, name: nameOf(me), rival: racers.length === 2 ? rival.name : null }), ...(racers.length > 2 ? { headline: titleFor(result, race.outcome, me) } : null) })} />
        </RaceResult>
      ) : null}
    >
      {racers.length > 2 ? <Standings race={race} racers={racers} me={me} /> : null}
    </RaceScreen>
  );
}

function Room({ code, device }) {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation(); // { asked } when the room was opened to race one friend
  const [link] = useState(() => new RoomLink({ code, device, getToken: (fresh) => currentUser.getIdToken(fresh) }));
  const { online, stopped, race, room, result } = useSyncExternalStore(link.subscribe, link.getState);

  useEffect(() => {
    link.open();
    return () => link.close();
  }, [link]);

  const inside = Boolean(room);
  useEffect(() => { if (inside) rememberRoom({ code, device }); }, [inside, code, device]);
  useEffect(() => { if (stopped === "no_room" && lastRoom()?.code === code) rememberRoom(null); }, [stopped, code]);

  const leave = () => navigate("/friends");
  if (stopped) {
    const other = device === "keys" ? "a phone" : "a computer";
    const [title, line] = stopped === "other_device" ? [`This room is for ${other}`, `Open the link on ${other}, or start a room of your own here.`] : STOPPED[stopped] ?? ["Something went wrong"];
    return (
      <RaceMessage title={title} line={line}>
        {stopped === "elsewhere" ? <button type="button" className="race-btn" onClick={() => link.resume()}>Use this tab <Key k="Enter" /></button> : null}
        {stopped === "outdated" ? <button type="button" className="race-btn" onClick={() => window.location.reload()}>Reload <Key k="Enter" /></button> : null}
        <button type="button" className="race-btn" data-quiet onClick={leave}>Back to friends <Key k="Escape" /></button>
      </RaceMessage>
    );
  }
  if (!room) return <RaceMessage waiting title="Opening the room"><button type="button" className="race-btn" data-quiet onClick={leave}>Back <Key k="Escape" /></button></RaceMessage>;
  return (
    <>
      <Lobby room={room} link={link} online={online} result={result} asked={state?.asked} onLeave={leave} />
      {race ? <RoomRace race={race} link={link} online={online} room={room} result={result?.at === race.id ? result : null} /> : null}
    </>
  );
}

export default function RoomPage() {
  const code = cleanRoomCode(useParams().code);
  const device = useDevice();
  return <Room key={`${code}${device}`} code={code} device={device} />;
}
