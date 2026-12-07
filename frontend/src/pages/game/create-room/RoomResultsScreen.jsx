import { m } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/user-avatar";

export function RoomResultsScreen({
  gameResult,
  isCoopResult,
  winningTeam,
  isMeWinner,
  myProgressScore,
  myWordsCompleted,
  myAccuracy,
  wordCount,
}) {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <Card className="border-primary/30 bg-card/80">
          <CardHeader className="text-center">
            <CardTitle className="font-sans text-2xl wrap-anywhere">
            {gameResult.isDraw
              ? "It's a Draw!"
              : isCoopResult && winningTeam
              ? `${winningTeam.name} Wins!`
              : isMeWinner
              ? "You Won"
              : "Better Luck Next Time!"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">Private match summary</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 rounded-md border border-border/60 bg-card/50 px-3 py-2 text-xs sm:grid-cols-3">
              <div className="flex items-center justify-between sm:block">
                <span className="text-muted-foreground">Your score</span>
                <span className="font-mono font-semibold">{myProgressScore} pts</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-muted-foreground">Words completed</span>
                <span className="font-mono font-semibold">{myWordsCompleted}</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-muted-foreground">Accuracy proxy</span>
                <span className="font-mono font-semibold">{myAccuracy}%</span>
              </div>
            </div>
            {isCoopResult ? (
              <div className="grid gap-3 md:grid-cols-2">
                {(gameResult.teamResults || []).map((team) => {
                const isWinningTeam = team.teamId === gameResult.winningTeamId && !gameResult.isDraw;
                return (
                  <div
                    key={team.teamId}
                    className={`rounded-md border ${
                      isWinningTeam ? "border-primary/60 bg-primary/5" : "border-border/60 bg-card/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-border/50 px-3 py-2">
                      <p className="min-w-0 font-semibold wrap-anywhere">{team.name}</p>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm font-bold">{team.score} pts</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{team.correctChars} chars</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {Math.min(
                            Math.max(
                              ...(team.members || []).map((member) => Number(member.progress || 0)),
                              0
                            ),
                            wordCount
                          )} words
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1 p-2">
                      {(team.members || []).map((member) => (
                        <div
                          key={member.playerId}
                          className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded border border-border/40 px-2 py-1.5"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                            <UserAvatar username={member.username} size="sm" />
                            <span className="truncate" title={member.username}>{member.username}</span>
                          </span>
                          <span className="text-right font-mono text-xs text-muted-foreground">
                            {member.score} pts
                          </span>
                          <span className="text-right font-mono text-xs text-muted-foreground">
                            {member.correctChars} ch
                          </span>
                          <span className="text-right font-mono text-xs text-muted-foreground">
                            {Math.min(Number(member.progress || 0), wordCount)} w
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            (gameResult.rankings || []).map((entry, index) => (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 ${
                  index === 0 ? "border-primary/50 bg-primary/5" : "border-border/60"
                }`}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    <UserAvatar username={entry.username} size="sm" />
                    <span className="min-w-0 wrap-anywhere">#{index + 1} {entry.username}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{entry.correctChars ?? 0} chars</p>
                </div>
                <p className="shrink-0 font-mono text-lg font-bold">{entry.score}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </m.div>
  );
}
