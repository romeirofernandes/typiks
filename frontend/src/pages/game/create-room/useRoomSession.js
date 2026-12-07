import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useViewport } from "@/hooks/useViewport";
import { useIsCoarsePointer } from "@/hooks/useIsCoarsePointer";
import { usePlayerPreferences } from "@/hooks/usePlayerPreferences";
import { apiFetch } from "@/lib/api-client";
import { getRoomLink } from "@/lib/links";
import { applyRoomMessage } from "./room-messages";
import {
  ROOM_SETTING_LIMITS,
  clampSettingValue,
  computeCoopProgress,
  computeRivalProgress,
  defaultSettings,
  findNextTeammate,
  getCurrentWord,
  getLiveSwitcherInput,
  getMyWordStats,
  getNextTeammateLabel,
  getProgressDisplay,
  getRoomFlags,
  getShouldCelebrate,
  getSubmitKeyConfig,
  getSwitcherState,
  normalizeRoomSettings,
  resetTypingSync,
  sanitizeRoomCode,
} from "./room-utils";
import { useRoomFriendInvites } from "./useRoomFriendInvites";
import { useRoomSocket } from "./useRoomSocket";
import { useRoomUserInfo } from "./useRoomUserInfo";

export function useRoomSession() {
  const { state: { currentUser } } = useAuth();
  const location = useLocation();

  const timerRef = useRef(null);
  const typingSyncRef = useRef({
    timeoutId: null,
    pendingInput: "",
    lastSentInput: "",
  });
  const activeTurnKeyRef = useRef(null);
  const currentUserIdRef = useRef(null);
  const myTeamIdRef = useRef(null);
  const inputRef = useRef(null);
  const autoJoinHandledRef = useRef(false);

  const [roomState, setRoomState] = useState(null);
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [settingsForm, setSettingsForm] = useState(defaultSettings);
  const [busy, setBusy] = useState(false);
  const [entryMode, setEntryMode] = useState("create");
  const [countdown, setCountdown] = useState(null);
  const [game, setGame] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [gameInput, setGameInput] = useState("");
  const [teamTypingInput, setTeamTypingInput] = useState("");
  const [gameResult, setGameResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [teamNameDrafts, setTeamNameDrafts] = useState({});
  const [teamNameLocks, setTeamNameLocks] = useState({});
  const [playerPreferences] = usePlayerPreferences();
  const isCoarsePointer = useIsCoarsePointer();
  const viewport = useViewport();

  const { userInfo, userInfoRef, isLoading } = useRoomUserInfo(currentUser);

  // react-doctor-disable-next-line query-mutation-missing-invalidation -- created room is consumed directly (payload.roomCode -> room websocket); no cached query stores it
  const createRoomMutation = useMutation({
    mutationFn: (settings) =>
      apiFetch(currentUser, "/api/rooms", {
        method: "POST",
        body: settings,
      }).then(({ data }) => data),
  });

  const handleRoomMessage = useCallback((message) => {
    applyRoomMessage(message, {
      setRoomState,
      setRoomCode,
      setSettingsForm,
      setCountdown,
      setGame,
      setTimeLeft,
      setGameInput,
      setTeamTypingInput,
      setGameResult,
      typingSyncRef,
    });
  }, []);

  const {
    wsStatus,
    connectToRoom,
    sendSocketMessage,
    sendSocketMessageSilently,
    disconnectFromRoom,
  } = useRoomSocket({
    currentUser,
    handleRoomMessage,
    userInfoRef,
    typingSyncRef,
    timerRef,
  });

  useEffect(() => {
    if (!game?.endTime || roomState?.state !== "playing") {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const update = () => {
      const remaining = Math.max(0, game.endTime - Date.now());
      setTimeLeft(Math.ceil(remaining / 1000));
    };

    update();
    timerRef.current = setInterval(update, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [game?.endTime, roomState?.state]);

  const createRoom = async () => {
    if (!currentUser) return;

    try {
      setBusy(true);
      const normalizedSettings = normalizeRoomSettings(settingsForm);
      setSettingsForm(normalizedSettings);

      const payload = await createRoomMutation.mutateAsync(normalizedSettings);

      setGameResult(null);
      await connectToRoom(payload.roomCode, payload.settings);
    } catch (error) {
      toast.error(error.message || "Could not create room.");
    } finally {
      setBusy(false);
    }
  };

  const joinRoom = async () => {
    const code = sanitizeRoomCode(joinCode);
    setJoinCode("");

    if (code.length !== 6) {
      toast.error("Enter a valid 6-character room code.");
      return;
    }

    setGameResult(null);
    await connectToRoom(code);
  };

  const leaveRoom = () => {
    disconnectFromRoom();
    setRoomState(null);
    setRoomCode("");
    setGame(null);
    setGameResult(null);
    setCountdown(null);
    setTimeLeft(0);
    setGameInput("");
    setTeamTypingInput("");
    setJoinCode("");
  };

  const copyRoomCode = async () => {
    if (!roomCode || copied) return;

    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy room code automatically.");
    }
  };

  const copyRoomLink = async () => {
    if (!roomCode || linkCopied) return;

    try {
      await navigator.clipboard.writeText(getRoomLink(roomCode));
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      toast.error("Could not copy invite link automatically.");
    }
  };

  const me = useMemo(() => {
    if (!roomState?.members || !currentUser) return null;
    return roomState.members.find((member) => member.id === currentUser.uid) || null;
  }, [currentUser, roomState?.members]);

  const { isLeader, isInRoom, isPlaying, isLobbyState, settingsLocked } =
    getRoomFlags(roomState, roomCode, currentUser);

  const coopTeams = useMemo(() => {
    if (!Array.isArray(roomState?.teams)) return [];
    return roomState.teams;
  }, [roomState?.teams]);

  const getTeamPlayers = useCallback((teamId) => {
    if (!roomState?.members) return [];
    return roomState.members.filter((member) => member.teamId === teamId);
  }, [roomState?.members]);

  const getUnassignedPlayers = useCallback(() => {
    if (!roomState?.members) return [];
    return roomState.members.filter((member) => !member.teamId);
  }, [roomState?.members]);

  const myTeamId = me?.teamId || null;

  useEffect(() => {
    currentUserIdRef.current = currentUser?.uid || null;
  }, [currentUser?.uid]);

  useEffect(() => {
    myTeamIdRef.current = myTeamId || null;
  }, [myTeamId]);

  const teamsValid = useMemo(() => {
    if (settingsForm.gameMode !== "coop") return true;
    if (!roomState?.members?.length || coopTeams.length < 2) return false;
    const activeTeams = coopTeams.filter((team) => getTeamPlayers(team.id).length > 0);
    const everyoneAssigned = roomState.members.every((member) => Boolean(member.teamId));
    return activeTeams.length >= 2 && everyoneAssigned;
  }, [settingsForm.gameMode, roomState?.members, coopTeams, getTeamPlayers]);

  const assignMeToTeam = (teamId) => {
    if (!isInRoom || settingsForm.gameMode !== "coop") return;
    sendSocketMessage({ type: "ROOM_ASSIGN_TEAM", teamId });
  };

  const updateTeamName = (teamId, value) => {
    setTeamNameDrafts((prev) => ({
      ...prev,
      [teamId]: value,
    }));
    setTeamNameLocks((prev) => ({
      ...prev,
      [teamId]: false,
    }));
  };

  const commitTeamName = (teamId) => {
    if (!isInRoom || settingsForm.gameMode !== "coop") return;
    const nextValue = (teamNameDrafts[teamId] ?? "").slice(0, 24);
    sendSocketMessage({ type: "ROOM_SET_TEAM_NAME", teamId, name: nextValue });
    setTeamNameLocks((prev) => ({
      ...prev,
      [teamId]: true,
    }));
  };

  const canStartGame = useMemo(() => {
    if (!isLeader || !roomState?.members || roomState.members.length < 2) return false;
    const otherMembers = roomState.members.filter((m) => m.id !== currentUser?.uid);
    const allReady = otherMembers.length > 0 && otherMembers.every((m) => m.ready);
    if (settingsForm.gameMode === "coop") {
      return allReady && teamsValid;
    }
    return allReady;
  }, [isLeader, roomState?.members, currentUser?.uid, settingsForm.gameMode, teamsValid]);

  const updateSettingsField = useCallback((field, rawValue) => {
    const limits = ROOM_SETTING_LIMITS[field];
    if (!limits) return;

    setSettingsForm((prev) => ({
      ...prev,
      [field]: clampSettingValue(rawValue, limits.min, limits.max, prev[field]),
    }));
  }, []);

  const myProgress = useMemo(() => {
    if (!game?.progress || !currentUser) {
      return { score: 0, currentWordIndex: 0 };
    }

    return (
      game.progress.find((entry) => entry.playerId === currentUser.uid) || {
        score: 0,
        currentWordIndex: 0,
      }
    );
  }, [currentUser, game?.progress]);

  const myTeamTurnState = useMemo(() => {
    if (!game?.teamTurnState || !myTeamId) return null;
    return game.teamTurnState[myTeamId] || null;
  }, [game?.teamTurnState, myTeamId]);
  const myTeamMembers = useMemo(() => {
    if (!myTeamId || !Array.isArray(roomState?.members)) return [];
    return roomState.members.filter((member) => member.teamId === myTeamId);
  }, [myTeamId, roomState?.members]);
  const { isSwitcherCoopActive, isMyTurnInSwitcher, switcherTurn } = getSwitcherState({
    settingsForm,
    game,
    myTeamTurnState,
    currentUser,
  });
  const activeTeammate = useMemo(() => {
    if (!isSwitcherCoopActive || !myTeamTurnState?.activePlayerId) return null;
    return myTeamMembers.find((member) => member.id === myTeamTurnState.activePlayerId) || null;
  }, [isSwitcherCoopActive, myTeamMembers, myTeamTurnState?.activePlayerId]);
  const nextTeammate = useMemo(
    () => findNextTeammate(isSwitcherCoopActive, myTeamMembers, myTeamTurnState?.activePlayerId),
    [isSwitcherCoopActive, myTeamMembers, myTeamTurnState?.activePlayerId]
  );
  const nextTeammateLabel = getNextTeammateLabel(nextTeammate, currentUser);

  const currentWord = getCurrentWord({
    isPlaying,
    game,
    isSwitcherCoopActive,
    myTeamTurnState,
    myProgress,
  });
  const { isAutoAdvanceEnabled, activeSubmitKeySet, activeSubmitLabel } =
    getSubmitKeyConfig(playerPreferences);

  const rivalProgress = useMemo(
    () =>
      computeRivalProgress({
        progress: game?.progress,
        currentUser,
        gameMode: settingsForm.gameMode,
        myTeamId,
        members: roomState?.members,
      }),
    [currentUser, game?.progress, myTeamId, roomState?.members, settingsForm.gameMode]
  );

  const coopProgress = useMemo(
    () =>
      computeCoopProgress({
        progress: game?.progress,
        myTeamId,
        members: roomState?.members,
        gameMode: settingsForm.gameMode,
      }),
    [game?.progress, myTeamId, roomState?.members, settingsForm.gameMode]
  );

  const { myTeamName, rivalTeamName, myProgressValue, rivalProgressValue } =
    getProgressDisplay({
      gameMode: settingsForm.gameMode,
      coopTeams,
      myTeamId,
      coopProgress,
      myProgress,
      rivalProgress,
    });

  const isCoopResult = gameResult?.mode === "coop";
  const winningTeam = useMemo(() => {
    if (!isCoopResult || !Array.isArray(gameResult?.teamResults)) return null;
    return (
      gameResult.teamResults.find((team) => team.teamId === gameResult.winningTeamId) || null
    );
  }, [isCoopResult, gameResult?.teamResults, gameResult?.winningTeamId]);
  const myResultTeamId = useMemo(() => {
    if (!isCoopResult || !Array.isArray(gameResult?.rankings) || !currentUser?.uid) return null;
    const mine = gameResult.rankings.find((entry) => entry.playerId === currentUser.uid);
    return mine?.teamId || null;
  }, [currentUser?.uid, gameResult?.rankings, isCoopResult]);
  const shouldCelebrate = getShouldCelebrate({
    gameResult,
    isCoopResult,
    currentUser,
    myResultTeamId,
  });

  const liveSwitcherInput = getLiveSwitcherInput({
    isSwitcherCoopActive,
    isMyTurnInSwitcher,
    teamTypingInput,
    myTeamTurnState,
    gameInput,
  });

  const submitWordIfCorrect = useCallback((rawInput) => {
    if (!isPlaying) return;
    if (isSwitcherCoopActive && !isMyTurnInSwitcher) return;

    const normalizedInput = String(rawInput || "").trim();
    if (!normalizedInput || !currentWord) return;
    if (normalizedInput !== currentWord) return;

    if (currentUser?.uid) {
      setGame((prev) => {
        if (!prev || !Array.isArray(prev.progress)) return prev;

        return {
          ...prev,
          progress: prev.progress.map((entry) => {
            if (entry.playerId !== currentUser.uid) return entry;
            return {
              ...entry,
              score: Number(entry.score || 0) + 1,
              currentWordIndex: Number(entry.currentWordIndex || 0) + 1,
            };
          }),
        };
      });
    }

    sendSocketMessage({ type: "PLAYER_INPUT", input: normalizedInput });
    resetTypingSync(typingSyncRef.current);
    setGameInput("");
    setTeamTypingInput("");
    // sendSocketMessage only reads wsRef, so a stale copy is fine (same deps as before the split)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid, currentWord, isMyTurnInSwitcher, isPlaying, isSwitcherCoopActive]);

  const submitWord = (event) => {
    if (event.key === " ") {
      event.preventDefault();
      return;
    }

    if (isAutoAdvanceEnabled) return;
    if (!activeSubmitKeySet.has(event.key)) return;
    event.preventDefault();
    submitWordIfCorrect(gameInput);
  };

  const handleGameInputChange = (event) => {
    if (isSwitcherCoopActive && !isMyTurnInSwitcher) {
      return;
    }

    const rawValue = String(event.target.value || "");
    const maxLength = currentWord.length;
    const nextValue = rawValue.replace(/\s/g, "").slice(0, maxLength).toLowerCase();
    if (nextValue === gameInput) return;
    setGameInput(nextValue);

    if (isSwitcherCoopActive) {
      const typingSync = typingSyncRef.current;
      typingSync.pendingInput = nextValue;

      if (!typingSync.timeoutId) {
        typingSync.timeoutId = window.setTimeout(() => {
          typingSync.timeoutId = null;
          const payloadInput = typingSync.pendingInput;
          if (payloadInput === typingSync.lastSentInput) return;
          const sent = sendSocketMessageSilently({ type: "PLAYER_TYPING", input: payloadInput });
          if (sent) {
            typingSync.lastSentInput = payloadInput;
          }
        }, 28);
      }

      if (rawValue.length === 0 && typingSync.lastSentInput !== "") {
        const sent = sendSocketMessageSilently({ type: "PLAYER_TYPING", input: "" });
        if (sent) {
          typingSync.pendingInput = "";
          typingSync.lastSentInput = "";
        }
      }
    }

    if (isAutoAdvanceEnabled) {
      submitWordIfCorrect(nextValue);
    }
  };

  const submitCurrentWord = () => {
    submitWordIfCorrect(gameInput);
  };

  useEffect(() => {
    if (!isPlaying || !isSwitcherCoopActive) return;

    if (!isMyTurnInSwitcher) {
      resetTypingSync(typingSyncRef.current);
      setGameInput("");
      return;
    }

    const nextKey = `${myTeamTurnState?.activePlayerId || ""}:${myTeamTurnState?.currentWordIndex || 0}`;
    if (activeTurnKeyRef.current !== nextKey) {
      activeTurnKeyRef.current = nextKey;
      setGameInput("");
      typingSyncRef.current.pendingInput = "";
      typingSyncRef.current.lastSentInput = "";
      return;
    }

    const incoming = String(myTeamTurnState?.currentInput || "");
    setGameInput((prev) => (incoming.length >= prev.length ? incoming : prev));
  }, [
    isMyTurnInSwitcher,
    isPlaying,
    isSwitcherCoopActive,
    myTeamTurnState?.activePlayerId,
    myTeamTurnState?.currentWordIndex,
    myTeamTurnState?.currentInput,
  ]);

  useEffect(() => {
    if (!isPlaying || !isSwitcherCoopActive || isMyTurnInSwitcher) return;
    setTeamTypingInput("");
  }, [
    isMyTurnInSwitcher,
    isPlaying,
    isSwitcherCoopActive,
    myTeamTurnState?.activePlayerId,
    myTeamTurnState?.currentWordIndex,
  ]);

  useEffect(() => {
    if (!isSwitcherCoopActive) {
      activeTurnKeyRef.current = null;
      return;
    }

    const key = `${myTeamTurnState?.activePlayerId || ""}:${myTeamTurnState?.currentWordIndex || 0}`;
    if (activeTurnKeyRef.current !== key) {
      activeTurnKeyRef.current = key;
    }
  }, [isSwitcherCoopActive, myTeamTurnState?.activePlayerId, myTeamTurnState?.currentWordIndex]);

  useEffect(() => {
    if (!isPlaying) return;
    if (isCoarsePointer) return;
    if (isSwitcherCoopActive && !isMyTurnInSwitcher) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    return () => clearTimeout(timer);
  }, [isCoarsePointer, isMyTurnInSwitcher, isPlaying, isSwitcherCoopActive]);

  const updateLeaderSettings = () => {
    if (!isLeader) return;
    sendSocketMessage({ type: "ROOM_UPDATE_SETTINGS", settings: settingsForm });
  };

  const {
    friendsForInvite,
    invitingFriendIdSet,
    pendingInviteFriendIdSet,
    sendFriendInvite,
  } = useRoomFriendInvites({ currentUser, roomCode, isInRoom, isLeader, isLobbyState });

  useEffect(() => {
    if (!Array.isArray(coopTeams) || coopTeams.length === 0) {
      setTeamNameDrafts({});
      setTeamNameLocks({});
      return;
    }

    setTeamNameDrafts((prev) => {
      const next = {};
      for (const team of coopTeams) {
        next[team.id] = prev[team.id] ?? team.name;
      }
      return next;
    });
    setTeamNameLocks((prev) => {
      const next = {};
      for (const team of coopTeams) {
        next[team.id] = prev[team.id] ?? true;
      }
      return next;
    });
  }, [coopTeams]);

  const { myWordsCompleted, myAccuracy } = getMyWordStats({
    isSwitcherCoopActive,
    myTeamTurnState,
    myProgress,
    game,
  });

  useEffect(() => {
    if (autoJoinHandledRef.current || !currentUser || isInRoom || isLoading) return;

    const inviteCode = sanitizeRoomCode(location.state?.joinRoomCode || "");
    if (inviteCode.length !== 6) return;

    autoJoinHandledRef.current = true;
    setEntryMode("join");
    setJoinCode(inviteCode);
    connectToRoom(inviteCode, settingsForm);
  }, [connectToRoom, currentUser, isInRoom, isLoading, location.state?.joinRoomCode, settingsForm]);

  return {
    currentUser,
    wsStatus,
    roomState,
    roomCode,
    joinCode,
    setJoinCode,
    settingsForm,
    setSettingsForm,
    userInfo,
    busy,
    entryMode,
    setEntryMode,
    countdown,
    game,
    timeLeft,
    gameInput,
    gameResult,
    copied,
    friendsForInvite,
    me,
    isLeader,
    isInRoom,
    isPlaying,
    isLobbyState,
    settingsLocked,
    coopTeams,
    getTeamPlayers,
    getUnassignedPlayers,
    myTeamId,
    teamsValid,
    canStartGame,
    myProgress,
    rivalProgress,
    myTeamTurnState,
    teamNameDrafts,
    teamNameLocks,
    myTeamName,
    rivalTeamName,
    myProgressValue,
    rivalProgressValue,
    isCoopResult,
    winningTeam,
    shouldCelebrate,
    liveSwitcherInput,
    switcherTurn,
    activeTeammate,
    nextTeammateLabel,
    currentWord,
    isAutoAdvanceEnabled,
    activeSubmitLabel,
    isCoarsePointer,
    viewport,
    isLoading,
    inputRef,
    myWordsCompleted,
    myAccuracy,
    invitingFriendIdSet,
    pendingInviteFriendIdSet,
    connectToRoom,
    createRoom,
    joinRoom,
    sendSocketMessage,
    leaveRoom,
    copyRoomCode,
    copyRoomLink,
    linkCopied,
    assignMeToTeam,
    updateTeamName,
    commitTeamName,
    updateSettingsField,
    submitWord,
    handleGameInputChange,
    submitCurrentWord,
    updateLeaderSettings,
    sendFriendInvite,
  };
}
