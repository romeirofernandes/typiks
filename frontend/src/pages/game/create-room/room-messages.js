import { toast } from "sonner";
import { resetTypingSync } from "./room-utils";

function handleRoomState(message, ctx) {
  ctx.setRoomState(message);
  ctx.setRoomCode(message.roomCode || "");
  ctx.setSettingsForm((prev) => ({
    ...prev,
    ...message.settings,
    coopMode: message.settings?.coopMode === "switcher" ? "switcher" : "normal",
  }));

  if (message.state === "lobby") {
    ctx.setCountdown(null);
    ctx.setGame(null);
    ctx.setTimeLeft(0);
    ctx.setGameInput("");
    ctx.setTeamTypingInput("");
  }

  if (message.state === "playing" && message.game) {
    ctx.setGame({
      words: message.game.words || [],
      progress: message.game.progress || [],
      teamTurnState: message.game.teamTurnState || {},
      coopMode: message.game.coopMode || "normal",
      endTime: message.game.endTime || null,
    });
    if (Number.isFinite(message.game.durationMs)) {
      ctx.setTimeLeft(Math.max(0, Math.ceil(message.game.durationMs / 1000)));
    }
  }
}

function handleGameStart(message, ctx) {
  ctx.setGame({
    words: Array.isArray(message.words) ? message.words : [],
    progress: [],
    teamTurnState: message.teamTurnState || {},
    coopMode: message.coopMode || "normal",
    endTime: message.endTime || null,
  });
  ctx.setCountdown(null);
  ctx.setGameResult(null);
  ctx.setGameInput("");
  ctx.setTeamTypingInput("");
  ctx.setTimeLeft(
    Number.isFinite(message.duration)
      ? Math.max(0, Math.ceil(message.duration / 1000))
      : 0
  );
}

function handleProgress(message, ctx) {
  ctx.setGame((prev) => {
    if (!prev) return prev;
    const nextProgress = Array.isArray(message.progress) ? message.progress : [];
    const nextTeamTurnState = message.teamTurnState || prev.teamTurnState || {};
    if (prev.progress === nextProgress && prev.teamTurnState === nextTeamTurnState) {
      return prev;
    }
    return {
      ...prev,
      progress: nextProgress,
      teamTurnState: nextTeamTurnState,
    };
  });
}

function handleTeamTyping(message, ctx) {
  ctx.setTeamTypingInput((prev) => {
    const nextInput = String(message.currentInput || "");
    return prev === nextInput ? prev : nextInput;
  });
}

function handleGameEnd(message, ctx) {
  ctx.setGameResult(message.results || null);
  ctx.setCountdown(null);
  ctx.setGameInput("");
  ctx.setTeamTypingInput("");
  resetTypingSync(ctx.typingSyncRef.current);
}

// Applies one room websocket message to the session state setters in ctx
export function applyRoomMessage(message, ctx) {
  switch (message.type) {
    case "ROOM_STATE":
      handleRoomState(message, ctx);
      break;

    case "ROOM_COUNTDOWN":
      ctx.setCountdown(Number.isFinite(message.count) ? message.count : null);
      break;

    case "ROOM_GAME_START":
      handleGameStart(message, ctx);
      break;

    case "ROOM_PROGRESS":
      handleProgress(message, ctx);
      break;

    case "ROOM_TEAM_TYPING":
      handleTeamTyping(message, ctx);
      break;

    case "ROOM_GAME_END":
      handleGameEnd(message, ctx);
      break;

    case "ROOM_ERROR":
      toast.error(message.error || "Room operation failed");
      break;

    default:
      break;
  }
}
