import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Image01Icon, Link01Icon } from "hugeicons-react";
import { useNavigate } from "react-router-dom";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { apiFetch } from "@/lib/api-client";
import { meKeys } from "@/lib/query-keys";
import { racePoster, shareChallenge, sharePoster } from "@/lib/share";
import { LocalRace } from "@/race/local-race";
import { RaceResult } from "@/race/RaceResult";
import { RaceScreen } from "@/race/RaceScreen";
import { RANKED_SECONDS, textFor } from "@shared/race.js";
import { WORDS_VERSION } from "@shared/race-words.js";

const NOTES = { recorded: "Recorded earlier", challenge: "Recorded earlier", pacer: "Computer", standin: "Computer" };
const LINES = {
  recorded: "Nobody was online, so this was a race they ran earlier. Your rating stays the same.",
  pacer: "Nobody was online, so this was the computer. Your rating stays the same.",
};

function newRace(rival) {
  return new LocalRace({ text: textFor(rival.seed, RANKED_SECONDS), seconds: RANKED_SECONDS, rivalKeys: rival.keys });
}

/**
 * Against a recording or the computer. `rival` is { kind, name, seed, keys }.
 * Works without an account; then the race is not kept.
 */
export function SoloRace({ rival }) {
  const { state: { currentUser } } = useAuth();
  const { data: me } = useMe();
  const device = useDevice();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [race, setRace] = useState(() => newRace(rival));
  const [runId, setRunId] = useState(null);

  useEffect(() => {
    // it has to be on screen before its clock starts
    const frame = requestAnimationFrame(() => race.begin());
    let gone = false;
    const stop = race.on("phase", (phase) => {
      if (phase !== "finished" || !currentUser) return;
      apiFetch(currentUser, { path: "/api/runs", method: "POST", body: { device, seed: rival.seed, words: WORDS_VERSION, keys: race.me.keys, misses: race.me.misses } })
        .then(({ data }) => {
          if (!gone) setRunId(data.id);
          queryClient.invalidateQueries({ queryKey: meKeys.all });
        })
        .catch(() => {}); // counts for nothing, so not worth a word when it cannot be kept
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      stop();
    };
  }, [race, rival, currentUser, device, queryClient]);

  const again = useCallback(() => {
    setRunId(null);
    setRace(newRace(rival));
  }, [rival]);
  const leave = useCallback(() => navigate(currentUser ? "/play" : "/", { replace: true }), [navigate, currentUser]);

  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape" && race.phase !== "finished") leave(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [race, leave]);

  const them = { name: rival.name, note: NOTES[rival.kind] };
  let next = { label: "Next race", onClick: () => navigate("/play", { replace: true, state: { search: true } }) };
  if (!currentUser) next = { label: "Race someone live", onClick: () => navigate("/signup") };

  return (
    <RaceScreen
      race={race}
      me={{ name: me?.username ?? "You" }}
      rival={them}
      result={(
        <RaceResult race={race} rival={them} line={LINES[rival.kind]} next={next} onLeave={leave}>
          <button type="button" className="race-btn" data-quiet onClick={again}>Try again <Key k="T" /></button>
          {runId ? <CopyButton k="L" icon={<Link01Icon size={18} />} run={() => shareChallenge(runId, race.me.wpm(race.durationMs))}>Challenge a friend</CopyButton> : null}
          <CopyButton what="image" k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(racePoster({ race, name: me?.username ?? "You", rival: rival.name }))} />
        </RaceResult>
      )}
    />
  );
}
