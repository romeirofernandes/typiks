import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { NumberRoll } from "@/components/motion/number-roll";
import { StableLabel } from "@/components/ui/stable-label";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ArrowLeft01Icon, ChartUpIcon, FloppyDiskIcon } from "hugeicons-react";
import { getRatingColor } from "./rating-color";

function isWinner(player, currentUser) {
  return player.id === currentUser.uid && player.won;
}

function getResultTitle(gameResults, currentUser) {
  if (gameResults.reason === "opponent_disconnected") return "Opponent Disconnected";
  if (gameResults.isDraw) return "It's a Draw!";
  if (isWinner(gameResults.player1, currentUser)) return "You Won";
  if (isWinner(gameResults.player2, currentUser)) return "You Won";
  return "Better Luck Next Time!";
}

function PlayerScoreCell({ player }) {
  return (
    <div className={`min-w-0 px-4 py-4 ${player.won ? "bg-primary/10" : "bg-card"}`}>
      <div className="flex flex-wrap-reverse items-start justify-between gap-2">
        <span className="flex min-w-0 items-start gap-2">
          <UserAvatar username={player.username} size="sm" plain />
          <span className="min-w-0 pt-1 text-sm font-medium wrap-anywhere">{player.username}</span>
        </span>
        {player.won ? (
          <span className="shrink-0 rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
            Winner
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-sans text-4xl font-semibold leading-none">
        <NumberRoll value={player.score} />
      </p>
      <p className="mt-1 text-xs text-muted-foreground">words</p>
    </div>
  );
}

function RatingUpdate({ displayRating }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <ChartUpIcon className="h-4 w-4" />
        New rating
      </span>
      <span className={`font-sans text-2xl font-semibold ${getRatingColor(displayRating)}`}>
        <NumberRoll value={displayRating} />
      </span>
    </div>
  );
}

const REMATCH_NOTICES = {
  declined: "Opponent declined the rematch.",
  timeout: "Rematch request timed out.",
  unavailable: "Opponent is unavailable for rematch.",
};

function RematchControls({ rematchState, onRematch }) {
  const notice = REMATCH_NOTICES[rematchState];

  return (
    <>
      <Button
        variant="outline"
        onClick={onRematch}
        className="h-11 w-full"
        disabled={rematchState === "pending" || rematchState === "declined"}
      >
        <StableLabel active={rematchState === "pending" ? 1 : 0} labels={["Rematch", "Rematch requested..."]} />
      </Button>
      {/* reserved line, so a notice doesn't push the card */}
      <p className="min-h-[1lh] text-center text-xs text-muted-foreground sm:col-span-2">{notice ?? ""}</p>
    </>
  );
}

export function GameResultsState({
  gameResults,
  currentUser,
  userStats,
  displayRating,
  onBack,
  setShowGuestUpgrade,
  rematchState,
  onRematch,
}) {
  return (
    <m.div {...enterAt(0)} className="flex flex-1 items-start justify-center py-2 sm:items-center sm:py-8">
      <div className="w-full max-w-lg overflow-hidden rounded-md border border-border bg-card">
        <div className="border-b border-border px-4 py-4 sm:px-5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Ranked result</p>
          <h2 className="mt-1 font-sans text-2xl font-semibold">{getResultTitle(gameResults, currentUser)}</h2>
        </div>

        <div className="grid grid-cols-2 gap-px bg-border">
          <PlayerScoreCell player={gameResults.player1} />
          <PlayerScoreCell player={gameResults.player2} />
        </div>

        {userStats ? <RatingUpdate displayRating={displayRating} /> : null}

        <div className="grid gap-2 border-t border-border p-4 sm:grid-cols-2 sm:p-5">
          <Button onClick={onBack} className="h-11 gap-2">
            <ArrowLeft01Icon className="h-4 w-4" />
            Dashboard
          </Button>
          <RematchControls rematchState={rematchState} onRematch={onRematch} />
          {currentUser?.isAnonymous ? (
            <Button
              variant="ghost"
              onClick={() => setShowGuestUpgrade(true)}
              className="h-11 gap-2 sm:col-span-2"
            >
              <FloppyDiskIcon className="h-4 w-4" />
              Save progress
            </Button>
          ) : null}
        </div>
      </div>
    </m.div>
  );
}
