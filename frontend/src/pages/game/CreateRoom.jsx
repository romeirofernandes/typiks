import Confetti from "react-confetti";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateRoomHeader, RoomEntryScreen } from "./create-room/RoomEntryScreen";
import { RoomLobbyScreen } from "./create-room/RoomLobbyScreen";
import { RoomPlayingScreen } from "./create-room/RoomPlayingScreen";
import { RoomResultsScreen } from "./create-room/RoomResultsScreen";
import { useRoomSession } from "./create-room/useRoomSession";

function CreateRoomSkeleton() {
  return (
    <div className="flex h-full flex-col gap-6 p-4 md:p-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function RoomCelebration({ show, viewport }) {
  if (!(show && viewport.width > 0 && viewport.height > 0)) {
    return null;
  }

  return (
    <Confetti width={viewport.width} height={viewport.height} recycle={false} numberOfPieces={160} gravity={0.2} tweenDuration={1800} />
  );
}

function RoomSetupScreen({
  isInRoom,
  entryMode,
  setEntryMode,
  settingsForm,
  setSettingsForm,
  updateSettingsField,
  createRoom,
  busy,
  joinCode,
  setJoinCode,
  joinRoom,
  wsStatus,
  ...lobbyProps
}) {
  return (
    <>
      <CreateRoomHeader />

      {!isInRoom ? (
        <RoomEntryScreen
          entryMode={entryMode}
          setEntryMode={setEntryMode}
          settingsForm={settingsForm}
          setSettingsForm={setSettingsForm}
          updateSettingsField={updateSettingsField}
          createRoom={createRoom}
          busy={busy}
          joinCode={joinCode}
          setJoinCode={setJoinCode}
          joinRoom={joinRoom}
          wsStatus={wsStatus}
        />
      ) : (
        <RoomLobbyScreen
          settingsForm={settingsForm}
          setSettingsForm={setSettingsForm}
          updateSettingsField={updateSettingsField}
          {...lobbyProps}
        />
      )}
    </>
  );
}

export default function CreateRoom() {
  const {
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
  } = useRoomSession();

  if (isLoading) {
    return <CreateRoomSkeleton />;
  }

  const wordCount = game?.words?.length || 0;

  return (
    <div className="flex h-full flex-col gap-6">
      <RoomCelebration show={gameResult && shouldCelebrate} viewport={viewport} />

      {isPlaying ? (
        <RoomPlayingScreen
          userInfo={userInfo}
          myProgress={myProgress}
          rivalProgress={rivalProgress}
          switcherTurn={switcherTurn}
          myTeamTurnState={myTeamTurnState}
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
          wordCount={wordCount}
          myTeamName={myTeamName}
          rivalTeamName={rivalTeamName}
          myProgressValue={myProgressValue}
          rivalProgressValue={rivalProgressValue}
        />
      ) : null}

      {gameResult ? (
        <RoomResultsScreen
          gameResult={gameResult}
          isCoopResult={isCoopResult}
          winningTeam={winningTeam}
          isMeWinner={gameResult.winnerId === currentUser?.uid}
          myProgressScore={myProgress.score}
          myWordsCompleted={myWordsCompleted}
          myAccuracy={myAccuracy}
          wordCount={wordCount}
        />
      ) : null}

      {!isPlaying ? (
        <RoomSetupScreen
          isInRoom={isInRoom}
          entryMode={entryMode}
          setEntryMode={setEntryMode}
          settingsForm={settingsForm}
          setSettingsForm={setSettingsForm}
          updateSettingsField={updateSettingsField}
          createRoom={createRoom}
          busy={busy}
          joinCode={joinCode}
          setJoinCode={setJoinCode}
          joinRoom={joinRoom}
          wsStatus={wsStatus}
          roomState={roomState}
          roomCode={roomCode}
          isLobbyState={isLobbyState}
          copied={copied}
          copyRoomCode={copyRoomCode}
          linkCopied={linkCopied}
          copyRoomLink={copyRoomLink}
          isLeader={isLeader}
          sendSocketMessage={sendSocketMessage}
          canStartGame={canStartGame}
          leaveRoom={leaveRoom}
          friendsForInvite={friendsForInvite}
          invitingFriendIdSet={invitingFriendIdSet}
          pendingInviteFriendIdSet={pendingInviteFriendIdSet}
          sendFriendInvite={sendFriendInvite}
          settingsLocked={settingsLocked}
          updateLeaderSettings={updateLeaderSettings}
          countdown={countdown}
          me={me}
          coopTeams={coopTeams}
          myTeamId={myTeamId}
          getTeamPlayers={getTeamPlayers}
          getUnassignedPlayers={getUnassignedPlayers}
          teamNameDrafts={teamNameDrafts}
          teamNameLocks={teamNameLocks}
          updateTeamName={updateTeamName}
          commitTeamName={commitTeamName}
          assignMeToTeam={assignMeToTeam}
          teamsValid={teamsValid}
        />
      ) : null}
    </div>
  );
}
