import { m } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

function PlayerScoreCard({ player }) {
  return (
    <div className={`min-w-0 rounded-md p-4 text-center ${
      player.won ? "bg-primary/10" : "bg-muted/50"
    }`}>
      <div className="flex flex-col items-center gap-2">
        <UserAvatar username={player.username} size="md" plain />
        <span className="max-w-full font-semibold wrap-anywhere">{player.username}</span>
      </div>
      <p className="font-sans text-3xl font-bold">
        {player.score}
      </p>
      {player.won && (
        <span className="font-mono text-xs text-primary">WINNER</span>
      )}
    </div>
  );
}

function RatingUpdate({ displayRating }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-md bg-muted/50 p-3">
      <ChartUpIcon className="h-4 w-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">
        New Rating:{" "}
        <span
          className={`font-semibold ${getRatingColor(displayRating)}`}
        >
          {displayRating}
        </span>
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
      {rematchState !== "declined" ? (
        <Button variant="outline" onClick={onRematch} className="w-full" disabled={rematchState === "pending"}>
          {rematchState === "pending" ? "Rematch Requested..." : "Rematch"}
        </Button>
      ) : null}
      {notice ? (
        <p className="text-center text-xs text-muted-foreground">{notice}</p>
      ) : null}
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
    <m.div
      key="finished"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-1 items-center justify-center py-12"
    >
      <Card className="w-full max-w-md overflow-hidden">
        <CardHeader className="text-center">
          <CardTitle className="font-sans text-2xl">
            {getResultTitle(gameResults, currentUser)}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 py-6">
          {/* Score Display */}
          <div className="grid grid-cols-2 gap-4">
            <PlayerScoreCard player={gameResults.player1} />
            <PlayerScoreCard player={gameResults.player2} />
          </div>

          {/* Rating Update */}
          {userStats && <RatingUpdate displayRating={displayRating} />}

          <Button onClick={onBack} className="w-full gap-2">
            <ArrowLeft01Icon className="h-4 w-4" />
            Back to Dashboard
          </Button>
          {currentUser?.isAnonymous ? (
            <Button
              variant="outline"
              onClick={() => setShowGuestUpgrade(true)}
              className="w-full gap-2"
            >
              <FloppyDiskIcon className="h-4 w-4" />
              Save progress
            </Button>
          ) : null}
          <RematchControls rematchState={rematchState} onRematch={onRematch} />
        </CardContent>
      </Card>
    </m.div>
  );
}
