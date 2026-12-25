import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { NumberRoll } from "@/components/motion/number-roll";
import { RankChip } from "@/components/ui/rank-chip";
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
    <m.div {...enterAt(0)}>
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="border-b border-border px-4 py-4 sm:px-5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Private match</p>
            <h2 className="mt-1 font-sans text-2xl font-semibold wrap-anywhere">
            {gameResult.isDraw
              ? "It's a Draw!"
              : isCoopResult && winningTeam
              ? `${winningTeam.name} Wins!`
              : isMeWinner
              ? "You Won"
              : "Better Luck Next Time!"}
            </h2>
          </div>
          <dl className="grid grid-cols-3 gap-px border-b border-border bg-border">
            {[
              ["Your score", <NumberRoll key="s" value={`${myProgressScore}`} />, "pts"],
              ["Words", <NumberRoll key="w" value={`${myWordsCompleted}`} />, null],
              ["Accuracy", <NumberRoll key="a" value={`${myAccuracy}%`} />, null],
            ].map(([label, value, unit]) => (
              <div key={label} className="min-w-0 bg-card px-4 py-3">
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-xl font-semibold">
                  {value}
                  {unit ? <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
          <div className="space-y-3 p-4 sm:p-5">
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
                        <p className="tabular-nums text-sm font-bold">{team.score} pts</p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">{team.correctChars} chars</p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">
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
                          <span className="text-right tabular-nums text-xs text-muted-foreground">
                            {member.score} pts
                          </span>
                          <span className="text-right tabular-nums text-xs text-muted-foreground">
                            {member.correctChars} ch
                          </span>
                          <span className="text-right tabular-nums text-xs text-muted-foreground">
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
            <ol className="divide-y divide-border">
              {(gameResult.rankings || []).map((entry, index) => (
                <li key={entry.playerId} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <RankChip rank={index + 1} />
                  <UserAvatar username={entry.username} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium wrap-anywhere">{entry.username}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{entry.correctChars ?? 0} chars</p>
                  </div>
                  <p className="shrink-0 font-sans text-xl font-semibold tabular-nums">{entry.score}</p>
                </li>
              ))}
            </ol>
          )}
          </div>
        </div>
    </m.div>
  );
}
