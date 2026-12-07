import { m } from "framer-motion";
import { PROGRESS } from "@/lib/ease";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Clock01Icon } from "hugeicons-react";
import { WordDisplay } from "@/components/game/WordDisplay";

function PlayerScoreCards({
  userInfo,
  myProgress,
  rivalProgress,
  switcherTurn,
  myTeamTurnState,
  wordCount,
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
            <UserAvatar username={userInfo.username} size="sm" />
            <span className="min-w-0 wrap-anywhere">{userInfo.username} (You)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-sans text-3xl font-bold text-primary">{myProgress.score}</div>
          <div className="font-mono text-xs text-muted-foreground">
            Word {(switcherTurn ? myTeamTurnState?.currentWordIndex ?? 0 : myProgress.currentWordIndex) + 1} / {wordCount}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
            <UserAvatar username={rivalProgress.username} size="sm" />
            <span className="min-w-0 wrap-anywhere">{rivalProgress.username}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-sans text-3xl font-bold">{rivalProgress.score}</div>
          <div className="font-mono text-xs text-muted-foreground">
            Word {rivalProgress.currentWordIndex + 1} / {wordCount}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SwitcherTurnBadge({ switcherTurn, activeTeammate, nextTeammateLabel }) {
  const isMyTurn = switcherTurn === "me";

  return (
    <div className="mt-2 flex items-center justify-between">
      <span className={`inline-flex items-center rounded-full px-2 py-1 text-[11px] font-mono uppercase tracking-[0.08em] ${
        isMyTurn
          ? "bg-primary/15 text-primary"
          : "bg-muted text-muted-foreground"
      }`}>
        {isMyTurn ? "Your Turn" : "Teammate Turn"}
      </span>
      {switcherTurn === "teammate" && activeTeammate ? (
        <span className="text-xs text-muted-foreground">
          Next: {nextTeammateLabel || "-"}
        </span>
      ) : null}
    </div>
  );
}

function getSwitcherHint(switcherTurn, activeTeammate, nextTeammateLabel) {
  const nextSuffix = nextTeammateLabel ? ` • ${nextTeammateLabel} next` : "";
  return switcherTurn === "me"
    ? `Your turn${nextSuffix}`
    : `${activeTeammate?.username || "Teammate"} typing${nextSuffix}`;
}

function TypingStatus({ liveSwitcherInput, isAutoAdvanceEnabled, activeSubmitLabel, inputRef }) {
  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="cursor-text rounded-md border border-border/50 bg-muted/30 p-4 text-center"
    >
      <p className="font-mono text-sm text-muted-foreground">
        {liveSwitcherInput.length > 0 ? (
          <span>
            Typing: <span className="text-foreground">{liveSwitcherInput}</span>
          </span>
        ) : (
          isAutoAdvanceEnabled
            ? "Type the full word correctly to auto-advance..."
            : `Type the word, then press ${activeSubmitLabel} to submit...`
        )}
      </p>
    </div>
  );
}

function TypingCard({
  switcherTurn,
  activeTeammate,
  nextTeammateLabel,
  currentWord,
  liveSwitcherInput,
  gameInput,
  handleGameInputChange,
  submitWord,
  isCoarsePointer,
  inputRef,
  isAutoAdvanceEnabled,
  activeSubmitLabel,
  submitCurrentWord,
  timeLeft,
}) {
  const isTeammateTurn = switcherTurn === "teammate";

  return (
    <Card className={switcherTurn === "me" ? "border-primary/60 ring-1 ring-primary/20" : ""}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="font-sans">In Match</CardTitle>
          <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 font-mono text-lg font-bold tabular-nums text-primary">
            <Clock01Icon className="h-4 w-4" />
            {timeLeft}s
          </div>
        </div>
        {switcherTurn ? (
          <SwitcherTurnBadge
            switcherTurn={switcherTurn}
            activeTeammate={activeTeammate}
            nextTeammateLabel={nextTeammateLabel}
          />
        ) : null}
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center">
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
            Type This Word
          </p>
          <WordDisplay word={currentWord} input={liveSwitcherInput} />
        </div>
        {switcherTurn ? (
          <p className="-mt-2 text-center text-xs text-muted-foreground">
            {getSwitcherHint(switcherTurn, activeTeammate, nextTeammateLabel)}
          </p>
        ) : null}

        <input
          ref={inputRef}
          value={gameInput}
          onChange={handleGameInputChange}
          onKeyDown={submitWord}
          aria-label="Type the next word"
          className={isCoarsePointer ? "h-11 w-full rounded-md border border-border/70 bg-background px-3 text-base" : "pointer-events-none absolute opacity-0"}
          disabled={isTeammateTurn}
          autoFocus={!isCoarsePointer}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="one-time-code"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="go"
          // ios only raises the keyboard from a tap, not the post-countdown focus()
          placeholder={isCoarsePointer ? "tap here to type" : undefined}
        />

        <TypingStatus
          liveSwitcherInput={liveSwitcherInput}
          isAutoAdvanceEnabled={isAutoAdvanceEnabled}
          activeSubmitLabel={activeSubmitLabel}
          inputRef={inputRef}
        />
        {isCoarsePointer && !isAutoAdvanceEnabled ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={submitCurrentWord}
            disabled={isTeammateTurn}
          >
            Submit Word
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

const PROGRESS_TONES = {
  primary: { text: "text-primary", bar: "bg-primary" },
  destructive: { text: "text-destructive", bar: "bg-destructive" },
};

function MatchProgressBar({ label, value, wordCount, tone }) {
  const classes = PROGRESS_TONES[tone];
  const ratio = value / (wordCount || 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
          {label}
        </span>
        <span className={`font-mono text-xs ${classes.text}`}>
          {Math.round(ratio * 100)}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <m.div
          className={`h-full w-full origin-left rounded-full ${classes.bar}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: ratio }}
          transition={PROGRESS}
        />
      </div>
    </div>
  );
}

export function RoomPlayingScreen({
  userInfo,
  myProgress,
  rivalProgress,
  switcherTurn,
  myTeamTurnState,
  activeTeammate,
  nextTeammateLabel,
  currentWord,
  liveSwitcherInput,
  gameInput,
  handleGameInputChange,
  submitWord,
  isCoarsePointer,
  inputRef,
  isAutoAdvanceEnabled,
  activeSubmitLabel,
  submitCurrentWord,
  timeLeft,
  wordCount,
  myTeamName,
  rivalTeamName,
  myProgressValue,
  rivalProgressValue,
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <PlayerScoreCards
        userInfo={userInfo}
        myProgress={myProgress}
        rivalProgress={rivalProgress}
        switcherTurn={switcherTurn}
        myTeamTurnState={myTeamTurnState}
        wordCount={wordCount}
      />

      <TypingCard
        switcherTurn={switcherTurn}
        activeTeammate={activeTeammate}
        nextTeammateLabel={nextTeammateLabel}
        currentWord={currentWord}
        liveSwitcherInput={liveSwitcherInput}
        gameInput={gameInput}
        handleGameInputChange={handleGameInputChange}
        submitWord={submitWord}
        isCoarsePointer={isCoarsePointer}
        inputRef={inputRef}
        isAutoAdvanceEnabled={isAutoAdvanceEnabled}
        activeSubmitLabel={activeSubmitLabel}
        submitCurrentWord={submitCurrentWord}
        timeLeft={timeLeft}
      />

      <div className="grid grid-cols-2 gap-4">
        <MatchProgressBar
          label={myTeamName}
          value={myProgressValue}
          wordCount={wordCount}
          tone="primary"
        />
        <MatchProgressBar
          label={rivalTeamName}
          value={rivalProgressValue}
          wordCount={wordCount}
          tone="destructive"
        />
      </div>
    </m.div>
  );
}
