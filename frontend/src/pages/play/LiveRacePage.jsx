import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Image01Icon, Link01Icon } from "hugeicons-react";
import { useNavigate, useParams } from "react-router-dom";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { meKeys } from "@/lib/query-keys";
import { racePoster, shareChallenge, sharePoster } from "@/lib/share";
import { verdictOf } from "@/lib/standing";
import { RaceLink } from "@/race/race-link";
import { RaceResult } from "@/race/RaceResult";
import { RaceScreen } from "@/race/RaceScreen";
import { RaceMessage } from "./RaceMessage";

const STOPPED = {
  signed_out: "Your sign-in has run out",
  race_over: "This race is over",
  not_your_race: "This race is between two other people",
  outdated: "typiks was just updated. Reload to race.",
  elsewhere: "This race is open in another tab",
};
const calledOff = {
  no_show: (name) => `${name} did not make it to the start`,
  left: (name) => `${name} left before the start`,
  nobody_typed: () => "Nobody typed, so there is no winner",
};

/** Somebody did not type themselves: [title, line]. */
function foulPlay({ caught, standing, ratings, me, rival }) {
  if (caught.includes(me.id)) return ["You were disqualified", `That did not look like a person typing, so you lose this race. ${verdictOf(standing)}`];
  const { before, after } = ratings?.[me.id] ?? {};
  const points = after > before ? `Your rating went up ${after - before} to ${after}.` : "This race costs you no points.";
  return [`${rival.username} was disqualified`, `That did not look like a person typing, so you win. ${points}`];
}

function ratingLine({ ratings, me, race }) {
  if (race.missed) return `You were offline when time ran out, so your last ${race.missed === 1 ? "letter" : `${race.missed} letters`} did not count.`;
  const mine = ratings?.[me.id];
  if (!mine) return null;
  if (mine.often) return "You two have raced a lot today, so this one does not change your rating.";
  const change = mine.after - mine.before;
  if (!change) return <>Your rating stays at <b>{mine.after}</b></>;
  return <>Your rating went {change > 0 ? "up" : "down"} {Math.abs(change)} to <b>{mine.after}</b></>;
}

function Rematch({ me, rival, rematch, onAsk }) {
  if (rival.left) return null;
  if (rematch.includes(me.id)) return <button type="button" className="race-btn" data-quiet disabled>Waiting for {rival.username}</button>;
  if (rematch.includes(rival.id)) return <button type="button" className="race-btn" data-wanted onClick={onAsk}>{rival.username} wants a rematch <Key k="R" /></button>;
  return <button type="button" className="race-btn" data-quiet onClick={onAsk}>Rematch <Key k="R" /></button>;
}

function LiveRace({ gameId }) {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [link] = useState(() => new RaceLink({ gameId, getToken: (fresh) => currentUser.getIdToken(fresh) }));
  const state = useSyncExternalStore(link.subscribe, link.getState);
  const { online, stopped, phase, reason, race, me, rival, ratings, caught } = state;

  useEffect(() => {
    link.open();
    return () => link.close();
  }, [link]);

  useEffect(() => {
    if (ratings) queryClient.invalidateQueries({ queryKey: meKeys.all });
  }, [ratings, queryClient]);

  const next = useCallback(() => navigate("/play", { replace: true, state: { search: true } }), [navigate]);
  const leave = useCallback(() => navigate("/play", { replace: true }), [navigate]);
  const nextButton = <button type="button" className="race-btn" onClick={next}>Find another race <Key k="Enter" /></button>;
  const leaveButton = <button type="button" className="race-btn" data-quiet onClick={leave}>Back <Key k="Escape" /></button>;

  // a finished race stays on screen whatever happens to the connection
  if (stopped && phase !== "finished") {
    return (
      <RaceMessage title={STOPPED[stopped] ?? "Something went wrong"}>
        {stopped === "elsewhere" ? <button type="button" className="race-btn" onClick={() => link.resume()}>Race here instead <Key k="Enter" /></button> : null}
        {stopped === "outdated" ? <button type="button" className="race-btn" onClick={() => window.location.reload()}>Reload <Key k="Enter" /></button> : null}
        {stopped === "elsewhere" || stopped === "outdated" ? null : nextButton}
        {leaveButton}
      </RaceMessage>
    );
  }
  if (phase === "void") {
    return <RaceMessage title={calledOff[reason](rival.username)}>{nextButton}{leaveButton}</RaceMessage>;
  }
  if (!race) {
    return <RaceMessage waiting title={rival ? `Waiting for ${rival.username}` : "Getting your race ready"}>{leaveButton}</RaceMessage>;
  }

  const runId = ratings?.[me.id]?.runId;
  const running = phase === "countdown";
  const [title, foul] = caught.length ? foulPlay(state) : [];
  let notice = null;
  if (running && !online) notice = "Reconnecting. Keep typing, it all counts.";
  const them = { name: rival.username, left: rival.left, note: running && rival.left ? "Left" : running && rival.away ? "Reconnecting" : null };
  return (
    <RaceScreen
      race={race}
      me={{ name: me.username }}
      rival={them}
      notice={notice}
      result={(
        <RaceResult race={race} rival={them} title={title} line={foul ?? ratingLine(state)} next={{ label: "Next race", onClick: next }} onLeave={leave}>
          {online && !foul ? <Rematch {...state} onAsk={() => link.rematch()} /> : null}
          {runId && !foul ? <CopyButton k="L" icon={<Link01Icon size={18} />} run={() => shareChallenge(runId, race.me.wpm(race.durationMs))}>Challenge a friend</CopyButton> : null}
          {foul ? null : <CopyButton what="image" k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(racePoster({ race, name: me.username, rival: rival.username }))} />}
        </RaceResult>
      )}
    />
  );
}

export default function LiveRacePage() {
  const { gameId } = useParams();
  return <LiveRace key={gameId} gameId={gameId} />;
}
