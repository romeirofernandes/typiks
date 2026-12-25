import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { findRace } from "@/race/find-race";
import { findRival } from "@/race/find-rival";

const RIVAL_READY_MS = 3500; // so that a rival is ready the moment we stop waiting for a person

const PROBLEMS = {
  elsewhere: "You are already looking for a race in another tab.",
  signed_out: "Your sign-in has run out. Sign in again to race.",
  banned: "You are banned from ranked races.",
  no_profile: "We could not find your profile. Sign out and in again.",
};

/** Finds somebody and goes to the race. `now` starts looking straight away, coming from a finished race. */
export function useRaceSearch({ speed, now = false }) {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(now);
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    if (!searching) return undefined;
    const looking = new AbortController();
    const { signal } = looking;
    const go = (to, options) => navigate(to, { ...options, replace: now });

    let rivalTimer = 0;
    const rival = new Promise((resolve) => {
      rivalTimer = setTimeout(() => resolve(findRival({ user: currentUser, device, speed })), RIVAL_READY_MS);
    });
    findRace({ device, getToken: () => currentUser.getIdToken(), signal })
      .then(async (gameId) => {
        if (gameId) return go(`/race/${gameId}`);
        const found = await rival;
        if (!signal.aborted) go("/race/solo", { state: found });
        return undefined;
      })
      .catch((error) => {
        if (signal.aborted) return;
        setProblem(PROBLEMS[error.message] ?? "Something went wrong. Try again.");
        setSearching(false);
      });
    return () => {
      looking.abort();
      clearTimeout(rivalTimer);
    };
    // the speed is only read when the search starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, currentUser, device, navigate, now]);

  useEffect(() => {
    // stopped looking: forget we were asked to, or coming back to this page later would start all over
    if (now && !searching) navigate("/play", { replace: true });
  }, [now, searching, navigate]);

  const start = useCallback(() => {
    setProblem(null);
    setSearching(true);
  }, []);
  const cancel = useCallback(() => setSearching(false), []);
  return { searching, problem, start, cancel };
}
