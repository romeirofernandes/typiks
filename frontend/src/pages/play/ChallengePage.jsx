import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDevice } from "@/hooks/useDevice";
import { apiFetch } from "@/lib/api-client";
import { runKeys } from "@/lib/query-keys";
import { USUAL_WPM } from "@/race/find-rival";
import { pacerKeys } from "@/race/typist";
import { RANKED_SECONDS, newSeed, textFor } from "@shared/race.js";
import { WORDS_VERSION } from "@shared/race-words.js";
import { RaceMessage } from "./RaceMessage";
import { SoloRace } from "./SoloRace";

/** The computer, at what would be their speed on the device you have in your hands. */
function standIn(run, device) {
  const seed = newSeed();
  const wpm = (run.wpm * USUAL_WPM[device]) / USUAL_WPM[run.device];
  return { kind: "standin", name: "Pacer", seed, keys: pacerKeys(textFor(seed, RANKED_SECONDS), wpm, RANKED_SECONDS * 1000) };
}

/** Someone sent you a race of theirs. One press and you are in it; no account needed. */
export default function ChallengePage() {
  const { runId } = useParams();
  const device = useDevice();
  const [rival, setRival] = useState(null);
  const { data: run, error, refetch } = useQuery({
    queryKey: runKeys.detail(runId),
    queryFn: () => apiFetch(`/api/runs/${encodeURIComponent(runId)}`).then(({ data }) => data.run),
    staleTime: Infinity,
    retry: (tries, { status }) => status !== 404 && tries < 2,
  });
  const fits = run?.device === device;
  const current = run?.words === WORDS_VERSION;

  const start = () => setRival(fits ? { kind: "challenge", name: run.username, seed: run.seed, keys: run.keys } : standIn(run, device));
  const ready = Boolean(run && current && !rival);
  useEffect(() => {
    if (!ready) return undefined;
    const onKey = (event) => {
      if (event.repeat || !["Enter", " "].includes(event.key) || event.target.closest?.("a, button")) return;
      event.preventDefault();
      start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (rival) return <SoloRace rival={rival} />;
  const home = <Link className="race-btn" data-quiet to="/">Go to typiks</Link>;
  if (error?.status === 404 || (run && !current)) return <RaceMessage title={run ? "This challenge is from before our words changed" : "This challenge does not exist any more"}>{home}</RaceMessage>;
  if (error) return <RaceMessage title="We could not load this challenge"><button type="button" className="race-btn" onClick={() => refetch()}>Try again</button></RaceMessage>;
  if (!run) return <RaceMessage waiting title="Getting the race ready" />;
  const speed = `${Math.round(run.wpm)} words a minute`;
  return (
    <RaceMessage
      art={<UserAvatar username={run.username} size="lg" />}
      title={fits ? `${run.username} typed ${speed}. Beat them.` : `${run.username} typed ${speed} on a ${run.device === "thumbs" ? "phone" : "keyboard"}`}
      line={fits ? "Same words, 15 seconds. A wrong key just waits for the right one." : `Open this link on a ${run.device === "thumbs" ? "phone" : "computer"} to race them. Here you can race the computer at the same level.`}
    >
      <button type="button" className="race-btn" onClick={start}>{fits ? "Race" : "Race the computer"} {device === "keys" ? <kbd>Enter</kbd> : null}</button>
    </RaceMessage>
  );
}
