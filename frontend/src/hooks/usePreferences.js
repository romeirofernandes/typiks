import { useSyncExternalStore } from "react";
import { getPreferences, subscribeToPreferences } from "@/lib/player-preferences";

/** What you chose on this device: { raceLook, rivalCursor, accent, sound, volume }. Change it with setPreferences. */
export const usePreferences = () => useSyncExternalStore(subscribeToPreferences, getPreferences);
