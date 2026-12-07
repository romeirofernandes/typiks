import {
  getSubmitKeyOptionById,
  NEXT_WORD_CONDITIONS,
} from "@/lib/player-preferences";

export function sanitizeRoomCode(rawCode) {
  if (typeof rawCode !== "string") return "";
  return rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function defaultSettings() {
  return {
    maxPlayers: 6,
    roundTimeSeconds: 60,
    wordCount: 30,
    gameMode: "ffa",
    coopMode: "normal",
  };
}

export const ROOM_SETTING_LIMITS = {
  maxPlayers: { min: 2, max: 8 },
  roundTimeSeconds: { min: 20, max: 300 },
  wordCount: { min: 10, max: 120 },
};

export const GAME_MODES = [
  { id: "ffa", label: "Free For All", description: "Everyone competes individually" },
  { id: "coop", label: "Coop", description: "Team vs Team - join a team, set names, then ready up" },
];

export const COOP_MODES = [
  { id: "normal", label: "Normal", description: "All teammates type in parallel" },
  { id: "switcher", label: "Switcher", description: "Turns rotate by word in each team" },
];

export function clampSettingValue(rawValue, min, max, fallback) {
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function normalizeRoomSettings(settingsForm) {
  return {
    maxPlayers: clampSettingValue(
      settingsForm.maxPlayers,
      ROOM_SETTING_LIMITS.maxPlayers.min,
      ROOM_SETTING_LIMITS.maxPlayers.max,
      defaultSettings().maxPlayers
    ),
    roundTimeSeconds: clampSettingValue(
      settingsForm.roundTimeSeconds,
      ROOM_SETTING_LIMITS.roundTimeSeconds.min,
      ROOM_SETTING_LIMITS.roundTimeSeconds.max,
      defaultSettings().roundTimeSeconds
    ),
    wordCount: clampSettingValue(
      settingsForm.wordCount,
      ROOM_SETTING_LIMITS.wordCount.min,
      ROOM_SETTING_LIMITS.wordCount.max,
      defaultSettings().wordCount
    ),
    gameMode: settingsForm.gameMode === "coop" ? "coop" : "ffa",
    coopMode: settingsForm.coopMode === "switcher" ? "switcher" : "normal",
  };
}

export function resolveUserInfo(statsPayload, currentUser) {
  if (statsPayload) {
    return {
      username:
        statsPayload.username ||
        currentUser?.displayName ||
        currentUser?.email?.split("@")[0] ||
        "Player",
      rating: Number.isFinite(statsPayload.rating) ? statsPayload.rating : 800,
    };
  }
  return {
    username:
      currentUser?.displayName || currentUser?.email?.split("@")[0] || "Player",
    rating: 800,
  };
}

export function resetTypingSync(typingSync) {
  if (typingSync.timeoutId) {
    window.clearTimeout(typingSync.timeoutId);
    typingSync.timeoutId = null;
  }
  typingSync.pendingInput = "";
  typingSync.lastSentInput = "";
}

export function getRoomFlags(roomState, roomCode, currentUser) {
  const isLeader = Boolean(currentUser?.uid && roomState?.ownerId === currentUser.uid);
  return {
    isLeader,
    isInRoom: Boolean(roomState && roomCode),
    isPlaying: roomState?.state === "playing",
    isLobbyState: roomState?.state === "lobby",
    settingsLocked: !isLeader || roomState?.state !== "lobby",
  };
}

export function getSwitcherState({ settingsForm, game, myTeamTurnState, currentUser }) {
  const isSwitcherCoopActive =
    settingsForm.gameMode === "coop" && (game?.coopMode || settingsForm.coopMode) === "switcher";
  const isMyTurnInSwitcher = Boolean(myTeamTurnState?.activePlayerId === currentUser?.uid);
  let switcherTurn = null;
  if (isSwitcherCoopActive) {
    switcherTurn = isMyTurnInSwitcher ? "me" : "teammate";
  }
  return { isSwitcherCoopActive, isMyTurnInSwitcher, switcherTurn };
}

export function findNextTeammate(isSwitcherCoopActive, myTeamMembers, activePlayerId) {
  if (!isSwitcherCoopActive || !activePlayerId || myTeamMembers.length < 2) {
    return null;
  }
  const currentIndex = myTeamMembers.findIndex(
    (member) => member.id === activePlayerId
  );
  if (currentIndex < 0) return null;
  return myTeamMembers[(currentIndex + 1) % myTeamMembers.length] || null;
}

export function getNextTeammateLabel(nextTeammate, currentUser) {
  return nextTeammate?.id === currentUser?.uid ? "You're next" : nextTeammate?.username || "";
}

export function getCurrentWord({ isPlaying, game, isSwitcherCoopActive, myTeamTurnState, myProgress }) {
  if (!(isPlaying && Array.isArray(game?.words))) return "";
  const wordIndex = isSwitcherCoopActive
    ? myTeamTurnState?.currentWordIndex
    : myProgress.currentWordIndex;
  return game.words[wordIndex || 0] || "";
}

export function getSubmitKeyConfig(playerPreferences) {
  const activeSubmitKeyIds = Array.isArray(playerPreferences.submitKeyIds)
    ? playerPreferences.submitKeyIds
    : [playerPreferences.submitKeyId].filter(Boolean);
  const activeSubmitKeys = activeSubmitKeyIds.map((id) => getSubmitKeyOptionById(id));
  return {
    isAutoAdvanceEnabled:
      playerPreferences.nextWordCondition === NEXT_WORD_CONDITIONS.auto,
    activeSubmitKeySet: new Set(activeSubmitKeys.map((option) => option.key)),
    activeSubmitLabel: activeSubmitKeys.map((option) => option.label).join(" / "),
  };
}

export function computeRivalProgress({ progress, currentUser, gameMode, myTeamId, members }) {
  if (!progress || !currentUser) {
    return { username: "Opponent", score: 0, currentWordIndex: 0 };
  }

  const others = progress.filter((entry) => entry.playerId !== currentUser.uid);
  const filteredOthers =
    gameMode === "coop" && myTeamId && Array.isArray(members)
      ? others.filter((entry) => {
          const member = members.find((item) => item.id === entry.playerId);
          return member?.teamId && member.teamId !== myTeamId;
        })
      : others;

  const candidateProgress = filteredOthers.length > 0 ? filteredOthers : others;
  if (candidateProgress.length === 0) {
    return { username: "Opponent", score: 0, currentWordIndex: 0 };
  }

  return candidateProgress.reduce((best, candidate) => {
    if (candidate.score !== best.score) return candidate.score > best.score ? candidate : best;
    return candidate.currentWordIndex > best.currentWordIndex ? candidate : best;
  });
}

export function computeCoopProgress({ progress, myTeamId, members, gameMode }) {
  if (gameMode !== "coop" || !Array.isArray(progress) || !Array.isArray(members)) {
    return null;
  }

  const teamByPlayerId = new Map(
    members.map((member) => [member.id, member.teamId || null])
  );

  const aggregates = new Map();
  for (const entry of progress) {
    const teamId = teamByPlayerId.get(entry.playerId);
    if (!teamId) continue;

    if (!aggregates.has(teamId)) {
      aggregates.set(teamId, {
        teamId,
        score: 0,
        correctChars: 0,
        currentWordIndex: 0,
      });
    }

    const bucket = aggregates.get(teamId);
    bucket.score += Number(entry.score || 0);
    bucket.correctChars += Number(entry.correctChars || 0);
    bucket.currentWordIndex = Math.max(
      bucket.currentWordIndex,
      Number(entry.currentWordIndex || 0)
    );
  }

  const myTeam = myTeamId ? aggregates.get(myTeamId) || null : null;
  let rivalTeam = null;
  for (const bucket of aggregates.values()) {
    if (bucket.teamId === myTeamId) continue;
    if (!rivalTeam) {
      rivalTeam = bucket;
      continue;
    }
    if (bucket.currentWordIndex > rivalTeam.currentWordIndex) {
      rivalTeam = bucket;
    }
  }

  return { myTeam, rivalTeam };
}

export function getProgressDisplay({
  gameMode,
  coopTeams,
  myTeamId,
  coopProgress,
  myProgress,
  rivalProgress,
}) {
  if (gameMode === "coop") {
    return {
      myTeamName: coopTeams.find((team) => team.id === myTeamId)?.name || "Your Team",
      rivalTeamName:
        coopTeams.find((team) => team.id === coopProgress?.rivalTeam?.teamId)?.name || "Rival Team",
      myProgressValue: Number(coopProgress?.myTeam?.currentWordIndex || 0),
      rivalProgressValue: Number(coopProgress?.rivalTeam?.currentWordIndex || 0),
    };
  }
  return {
    myTeamName: "Your Progress",
    rivalTeamName: "Opponent Progress",
    myProgressValue: Number(myProgress.currentWordIndex || 0),
    rivalProgressValue: Number(rivalProgress.currentWordIndex || 0),
  };
}

export function getShouldCelebrate({ gameResult, isCoopResult, currentUser, myResultTeamId }) {
  return Boolean(
    gameResult && (
      (!isCoopResult && gameResult.winnerId === currentUser?.uid) ||
      (isCoopResult && myResultTeamId && gameResult.winningTeamId === myResultTeamId)
    )
  );
}

export function getLiveSwitcherInput({
  isSwitcherCoopActive,
  isMyTurnInSwitcher,
  teamTypingInput,
  myTeamTurnState,
  gameInput,
}) {
  if (!(isSwitcherCoopActive && !isMyTurnInSwitcher)) return gameInput;
  return String(teamTypingInput !== "" ? teamTypingInput : myTeamTurnState?.currentInput ?? "");
}

export function getMyWordStats({ isSwitcherCoopActive, myTeamTurnState, myProgress, game }) {
  const myWordProgress = Number(
    isSwitcherCoopActive
      ? myTeamTurnState?.currentWordIndex ?? myProgress.currentWordIndex ?? 0
      : myProgress.currentWordIndex ?? 0
  );
  const myWordsCompleted = Math.min(myWordProgress, game?.words?.length || 0);
  const myAccuracy =
    myWordProgress > 0
      ? Math.round((Number(myProgress.score || 0) / Math.max(1, myWordProgress)) * 100)
      : 0;
  return { myWordsCompleted, myAccuracy };
}
