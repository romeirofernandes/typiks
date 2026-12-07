import { RATING_TIERS, getTierByRating } from "@/lib/player-meta";

export const PROFILE_GRAPH_DAYS = 364;
export const UNSET_OPTION_VALUE = "__unset__";

const USERNAME_PATTERN = /^[a-z0-9._-]+$/i;

function finiteOr(value, fallback) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

export function normalizeProfileStats(stats) {
  return {
    username: stats?.username ?? "",
    rating: finiteOr(stats?.rating, 800),
    gamesPlayed: finiteOr(stats?.gamesPlayed, 0),
    gamesWon: finiteOr(stats?.gamesWon, 0),
    winRate: finiteOr(stats?.winRate, 0),
  };
}

export function getProfileUsername(profileStats, currentUser) {
  return (
    profileStats.username ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "Player"
  );
}

export function isValidUsernameDraft(usernameDraft) {
  const trimmed = usernameDraft.trim();
  return (
    USERNAME_PATTERN.test(trimmed) &&
    trimmed.length >= 3 &&
    trimmed.length <= 24
  );
}

// Returns an error message for an invalid username, or "" when it can be saved
export function validateUsername(value) {
  if (value.length < 3 || value.length > 24) {
    return "Username must be 3-24 characters long.";
  }
  if (!USERNAME_PATTERN.test(value)) {
    return "Username can only contain letters, numbers, dots, dashes or underscores.";
  }
  return "";
}

export function getUsernameAvailability({
  usernameDraft,
  username,
  draftIsValid,
  debouncedUsername,
  isFetching,
  available,
}) {
  const draft = usernameDraft.trim().toLowerCase();
  if (usernameDraft.trim().length === 0 || draft === username.trim().toLowerCase()) {
    return "idle";
  }
  if (!draftIsValid) return "invalid";
  if (draft !== debouncedUsername) return "checking";
  if (isFetching) return "checking";
  return available ? "available" : "taken";
}

export function getSubmitKeyIds(preferences) {
  return Array.isArray(preferences.submitKeyIds)
    ? preferences.submitKeyIds
    : [preferences.submitKeyId].filter(Boolean);
}

export function getNextSubmitKeyIds(prev, index, normalizedValue) {
  const currentIds = getSubmitKeyIds(prev);

  const draft = [currentIds[0] || "enter", currentIds[1] || null];

  if (index === 0) {
    draft[0] = normalizedValue || "enter";
    if (draft[1] === draft[0]) {
      draft[1] = null;
    }
  } else {
    draft[1] = normalizedValue;
    if (draft[1] && draft[1] === draft[0]) {
      draft[1] = null;
    }
  }

  return draft.filter(Boolean);
}

export function getTierProgress(rating) {
  const currentTier = getTierByRating(rating);
  const currentTierIndex = RATING_TIERS.findIndex((tier) => tier.label === currentTier.label);
  const nextTier = currentTierIndex > 0 ? RATING_TIERS[currentTierIndex - 1] : null;
  const tierProgressPercent = nextTier
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((Number(rating) - currentTier.min) /
              (nextTier.min - currentTier.min)) *
              100
          )
        )
      )
    : 100;

  return { currentTier, nextTier, tierProgressPercent };
}
