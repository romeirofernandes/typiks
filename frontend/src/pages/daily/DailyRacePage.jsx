import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Image01Icon, Link01Icon } from "hugeicons-react";
import { useNavigate } from "react-router-dom";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { apiFetch } from "@/lib/api-client";
import { dailyKeys } from "@/lib/query-keys";
import { racePoster, shareDaily, sharePoster } from "@/lib/share";
import { verdictOf } from "@/lib/standing";
import { RaceMessage } from "@/pages/play/RaceMessage";
import { keepTry, loadTry } from "@/race/daily-try";
import { LocalRace } from "@/race/local-race";
import { RaceResult } from "@/race/RaceResult";
import { RaceScreen } from "@/race/RaceScreen";
import { COUNTDOWN_MS, RANKED_SECONDS, textFor } from "@shared/race.js";
import { WORDS_VERSION } from "@shared/race-words.js";

/** Your place, once the result is in. */
function Outcome({ race, name, onLeave }) {
  const { data: board, isError, isFetching, refetch } = useDaily();
  const mine = board?.me;
  let line = "Handing in your race";
  if (mine) line = <>Number <b>{mine.place}</b> of <b>{board.total}</b> today{board.streak > 1 ? <>, <b>{board.streak}</b> days in a row</> : null}</>;
  else if (isError) line = "We could not hand it in yet. It is safe on this device, and goes in when you are back online.";
  // handed in and not taken: it was not a person
  const caught = board && !isFetching && !mine && board.standing;
  if (caught) line = `That did not look like a person typing, so it is not on the board. ${verdictOf(caught)}`;
  const wpm = race.me.wpm(race.durationMs);
  const picture = () => sharePoster({ ...racePoster({ race, name }), headline: `Number ${mine.place} of ${board.total} today` });
  return (
    <RaceResult race={race} title={caught ? "You were disqualified" : undefined} line={line} next={{ label: "See today’s board", onClick: onLeave }} onLeave={onLeave} share={mine ? (
      <>
        <CopyButton quiet k="L" icon={<Link01Icon size={18} />} run={() => shareDaily({ ...board, wpm, place: mine.place })}>Link</CopyButton>
        <CopyButton quiet k="C" icon={<Image01Icon size={18} />} run={picture}>Image</CopyButton>
      </>
    ) : null}>
      {isError ? <button type="button" className="race-btn" data-quiet disabled={isFetching} onClick={() => refetch()}>Try again <Key k="T" /></button> : null}
    </RaceResult>
  );
}

function DailyRace({ race, attempt }) {
  const { state: { currentUser: { uid } } } = useAuth();
  const { data: me } = useMe();
  const device = useDevice();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const leave = useCallback(() => navigate("/daily", { replace: true }), [navigate]);

  useEffect(() => {
    const keep = () => keepTry(uid, device, { ...attempt, keys: race.me.keys, misses: race.me.misses, over: race.phase === "finished" });
    const stop = race.on("phase", (phase) => {
      if (phase !== "finished") return;
      keep();
      queryClient.resetQueries({ queryKey: dailyKeys.all }); // which hands it in
    });
    const timer = setInterval(keep, 1000);
    window.addEventListener("pagehide", keep);
    return () => {
      // leaving in the middle: whatever is typed by now is the result
      if (race.phase === "racing") race.stop();
      stop();
      clearInterval(timer);
      window.removeEventListener("pagehide", keep);
    };
  }, [race, attempt, uid, device, queryClient]);

  return <RaceScreen race={race} me={{ name: me?.username ?? "You" }} result={<Outcome race={race} name={me?.username ?? "You"} onLeave={leave} />} />;
}

const PROBLEMS = {
  403: "You are banned from the daily race",
  409: "typiks was just updated. Reload to race.",
  done: "You already raced today",
  gone: "You started today’s race and did not finish it",
};

/** Starts today's try, or carries on with it where the clock is now. */
export default function DailyRacePage() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const navigate = useNavigate();
  const [current, setCurrent] = useState(null);
  const [problem, setProblem] = useState(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let gone = false;
    apiFetch(currentUser, { path: "/api/daily/start", method: "POST", body: { device, words: WORDS_VERSION } }).then(({ data }) => {
      if (gone) return;
      const { day, seed, startedAt, now, done } = data;
      const before = loadTry(currentUser.uid, device);
      const mine = before?.day === day ? before : null;
      const running = now - startedAt; // how long ago the clock started, by the server's own clock
      if (done || mine?.over) return setProblem("done");
      if (!mine && running > COUNTDOWN_MS + RANKED_SECONDS * 1000) return setProblem("gone");
      setCurrent({
        attempt: { day, endsAt: Date.now() - running + COUNTDOWN_MS + RANKED_SECONDS * 1000 },
        race: new LocalRace({
          text: textFor(seed, RANKED_SECONDS),
          seconds: RANKED_SECONDS,
          startAt: performance.now() - running + COUNTDOWN_MS,
          keys: mine?.keys,
          misses: mine?.misses,
        }),
      });
      return undefined;
    }).catch((error) => { if (!gone) setProblem(error.status ?? "offline"); });
    return () => { gone = true; };
  }, [currentUser, device, tries]);

  if (current) return <DailyRace {...current} />;
  const back = <button type="button" className="race-btn" data-quiet onClick={() => navigate("/daily", { replace: true })}>Back <Key k="Escape" /></button>;
  if (!problem) return <RaceMessage waiting title="Getting today’s words" />;
  if (PROBLEMS[problem]) {
    return <RaceMessage title={PROBLEMS[problem]}>{problem === 409 ? <button type="button" className="race-btn" onClick={() => window.location.reload()}>Reload <Key k="Enter" /></button> : null}{back}</RaceMessage>;
  }
  return (
    <RaceMessage title="We could not start the race" line="Your try is still there.">
      <button type="button" className="race-btn" onClick={() => { setProblem(null); setTries(tries + 1); }}>Try again <Key k="Enter" /></button>{back}
    </RaceMessage>
  );
}
