import { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useStats } from "@/hooks/useStats";
import { useActivity } from "@/hooks/useActivity";
import { usePlayerPreferences } from "@/hooks/usePlayerPreferences";
import {
  NEXT_WORD_CONDITIONS,
  savePlayerPreferences,
} from "@/lib/player-preferences";
import { apiFetch } from "@/lib/api-client";
import { userKeys } from "@/lib/query-keys";
import {
  PROFILE_GRAPH_DAYS,
  UNSET_OPTION_VALUE,
  getNextSubmitKeyIds,
  getProfileUsername,
  getSubmitKeyIds,
  getTierProgress,
  getUsernameAvailability,
  isValidUsernameDraft,
  normalizeProfileStats,
  validateUsername,
} from "./profile-utils";

function useUsernameEditor({ currentUser, queryClient, username }) {
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [debouncedUsername, setDebouncedUsername] = useState("");

  const draftIsValid = isValidUsernameDraft(usernameDraft);

  useEffect(() => {
    const timerId = setTimeout(() => {
      const value = usernameDraft.trim().toLowerCase();
      setDebouncedUsername(draftIsValid ? value : "");
    }, 350);
    return () => clearTimeout(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameDraft]);

  const usernameAvailabilityQuery = useQuery({
    queryKey: userKeys.usernameAvailable(debouncedUsername),
    queryFn: () =>
      apiFetch(
        currentUser,
        `/api/users/username/available?username=${encodeURIComponent(debouncedUsername)}`
      ).then(({ data }) => data),
    enabled:
      Boolean(currentUser) &&
      Boolean(debouncedUsername) &&
      debouncedUsername.toLowerCase() !== username.trim().toLowerCase(),
    staleTime: 15 * 1000,
  });

  const usernameAvailability = getUsernameAvailability({
    usernameDraft,
    username,
    draftIsValid,
    debouncedUsername,
    isFetching: usernameAvailabilityQuery.isFetching,
    available: usernameAvailabilityQuery.data?.available,
  });

  const handleSaveUsername = async () => {
    if (!currentUser) return;

    const value = usernameDraft.trim();
    const validationError = validateUsername(value);
    if (validationError) {
      setUsernameError(validationError);
      return;
    }

    setIsSavingUsername(true);
    setUsernameError("");

    try {
      const { data } = await apiFetch(
        currentUser,
        `/api/users/${currentUser.uid}/username`,
        {
          method: "PATCH",
          body: { username: value },
        }
      );
      queryClient.setQueryData(userKeys.stats(currentUser.uid), (old) =>
        old ? { ...old, username: data.username } : old
      );
      queryClient.invalidateQueries({
        queryKey: userKeys.detail(currentUser.uid),
      });
      setIsUsernameDialogOpen(false);
      setUsernameDraft("");
    } catch (error) {
      if (error?.status === 409) {
        setUsernameError("That username is already taken.");
      } else {
        console.error("Failed to persist username:", error);
        setUsernameError("Could not update your username. Please try again.");
      }
    } finally {
      setIsSavingUsername(false);
    }
  };

  return {
    isUsernameDialogOpen,
    setIsUsernameDialogOpen,
    usernameDraft,
    setUsernameDraft,
    usernameError,
    setUsernameError,
    usernameAvailability,
    isSavingUsername,
    handleSaveUsername,
  };
}

function useProfileLocation({ currentUser, queryClient, playerPreferences, setPlayerPreferences }) {
  const [isLocationEditing, setIsLocationEditing] = useState(false);
  const [isSavingLocation, setIsSavingLocation] = useState(false);

  const locationQuery = useQuery({
    queryKey: userKeys.location(currentUser?.uid),
    queryFn: () =>
      apiFetch(currentUser, `/api/users/${currentUser.uid}/location`).then(
        ({ data }) => ({ country: data?.country || "" })
      ),
    enabled: Boolean(currentUser),
    staleTime: 5 * 60 * 1000,
  });

  const persistLocationMutation = useMutation({
    mutationFn: (country) =>
      apiFetch(currentUser, `/api/users/${currentUser.uid}/location`, {
        method: "PATCH",
        body: { country: country || null },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userKeys.location(currentUser?.uid),
      });
      queryClient.invalidateQueries({
        queryKey: userKeys.detail(currentUser?.uid),
      });
    },
  });

  const persistLocation = async (country) => {
    if (!currentUser || !(locationQuery.isSuccess || locationQuery.isError)) return false;

    try {
      await persistLocationMutation.mutateAsync(country);
      return true;
    } catch (error) {
      console.error("Failed to persist location:", error);
      return false;
    }
  };

  const handleCountryChange = (value) => {
    setPlayerPreferences((prev) => {
      const next = savePlayerPreferences({
        ...prev,
        country: value,
      });
      return next;
    });
  };

  const handleSaveLocation = async () => {
    setIsSavingLocation(true);
    await persistLocation(playerPreferences.country);
    setIsSavingLocation(false);
    setIsLocationEditing(false);
  };

  return {
    locationQuery,
    isLocationEditing,
    setIsLocationEditing,
    isSavingLocation,
    handleCountryChange,
    handleSaveLocation,
  };
}

function useGameplayPreferences({ currentUser, queryClient, setPlayerPreferences }) {
  const userQuery = useQuery({
    queryKey: userKeys.detail(currentUser?.uid),
    queryFn: () =>
      apiFetch(currentUser, `/api/users/${currentUser.uid}`).then(
        ({ data }) => data?.user || {}
      ),
    enabled: Boolean(currentUser),
    staleTime: 5 * 60 * 1000,
  });

  const persistPreferenceMutation = useMutation({
    mutationFn: ({ field, value }) =>
      apiFetch(currentUser, `/api/users/${currentUser.uid}/preferences`, {
        method: "PATCH",
        body: { [field]: value },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userKeys.detail(currentUser?.uid),
      });
    },
  });

  const updatePreference = (field, value) => {
    setPlayerPreferences((prev) => {
      const normalizedValue = value === UNSET_OPTION_VALUE ? "" : value;
      const next = savePlayerPreferences({
        ...prev,
        [field]: normalizedValue,
      });
      return next;
    });

    if (field === "nextWordCondition" && currentUser) {
      void persistPreferenceMutation
        .mutateAsync({ field, value })
        .catch(() => {
          // optimistic local update persists on next render; failure leaves the local value
        });
    }
  };

  const updateSubmitKey = (index, value) => {
    const normalizedValue = value === UNSET_OPTION_VALUE ? null : value;

    setPlayerPreferences((prev) => {
      const nextSubmitKeyIds = getNextSubmitKeyIds(prev, index, normalizedValue);
      const next = savePlayerPreferences({
        ...prev,
        submitKeyIds: nextSubmitKeyIds,
      });
      return next;
    });
  };

  return { userQuery, updatePreference, updateSubmitKey };
}

export function useProfileSettings() {
  const { state: { currentUser } } = useAuth();
  const queryClient = useQueryClient();
  const [playerPreferences, setPlayerPreferences] = usePlayerPreferences();
  const [showConnectAccount, setShowConnectAccount] = useState(false);

  const { stats } = useStats();
  const profileStats = useMemo(() => normalizeProfileStats(stats), [stats]);
  const username = getProfileUsername(profileStats, currentUser);

  const usernameEditor = useUsernameEditor({ currentUser, queryClient, username });

  const { activity: activityData, maxCount } = useActivity(PROFILE_GRAPH_DAYS);

  const { locationQuery, ...location } = useProfileLocation({
    currentUser,
    queryClient,
    playerPreferences,
    setPlayerPreferences,
  });

  const { userQuery, updatePreference, updateSubmitKey } = useGameplayPreferences({
    currentUser,
    queryClient,
    setPlayerPreferences,
  });

  useEffect(() => {
    const country = locationQuery.data?.country || "";
    setPlayerPreferences((prev) =>
      prev.country === country
        ? prev
        : savePlayerPreferences({ ...prev, country })
    );
  }, [locationQuery.data, setPlayerPreferences]);

  useEffect(() => {
    if (!userQuery.data) return;
    const apiCondition = userQuery.data.nextWordCondition;
    if (
      apiCondition === NEXT_WORD_CONDITIONS.auto ||
      apiCondition === NEXT_WORD_CONDITIONS.manual
    ) {
      setPlayerPreferences((prev) =>
        prev.nextWordCondition === apiCondition
          ? prev
          : savePlayerPreferences({ ...prev, nextWordCondition: apiCondition })
      );
    }
  }, [userQuery.data, setPlayerPreferences]);

  const submitKeyIds = getSubmitKeyIds(playerPreferences);
  const submitKeyOne = submitKeyIds[0] || "enter";
  const submitKeyTwo = submitKeyIds[1] || UNSET_OPTION_VALUE;
  const { currentTier, nextTier, tierProgressPercent } = getTierProgress(profileStats.rating);

  return {
    reducerMotion: useReducedMotion(),
    currentUser,
    username,
    profileStats,
    currentTier,
    nextTier,
    tierProgressPercent,
    playerPreferences,
    submitKeyOne,
    submitKeyTwo,
    activityData,
    maxCount,
    ...location,
    ...usernameEditor,
    updatePreference,
    updateSubmitKey,
    showConnectAccount,
    setShowConnectAccount,
  };
}
