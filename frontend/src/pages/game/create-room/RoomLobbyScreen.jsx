import { m } from "framer-motion";
import {
  CoopTeamsCard,
  FfaMembersCard,
  InviteFriendsCard,
  RoomCodeCard,
  RoomCountdownCard,
  RoomSettingsCard,
} from "./RoomLobbyCards";

function LobbyMembersCard({
  roomState,
  me,
  settingsForm,
  coopTeams,
  isLeader,
  myTeamId,
  sendSocketMessage,
  getTeamPlayers,
  getUnassignedPlayers,
  teamNameDrafts,
  teamNameLocks,
  updateTeamName,
  commitTeamName,
  assignMeToTeam,
  teamsValid,
}) {
  if (settingsForm.gameMode === "ffa") {
    return (
      <FfaMembersCard
        roomState={roomState}
        me={me}
        gameMode={settingsForm.gameMode}
        myTeamId={myTeamId}
        sendSocketMessage={sendSocketMessage}
      />
    );
  }

  return (
    <CoopTeamsCard
      roomState={roomState}
      coopTeams={coopTeams}
      isLeader={isLeader}
      myTeamId={myTeamId}
      sendSocketMessage={sendSocketMessage}
      getTeamPlayers={getTeamPlayers}
      getUnassignedPlayers={getUnassignedPlayers}
      teamNameDrafts={teamNameDrafts}
      teamNameLocks={teamNameLocks}
      updateTeamName={updateTeamName}
      commitTeamName={commitTeamName}
      assignMeToTeam={assignMeToTeam}
      teamsValid={teamsValid}
    />
  );
}

export function RoomLobbyScreen({
  roomState,
  roomCode,
  isLobbyState,
  copied,
  copyRoomCode,
  linkCopied,
  copyRoomLink,
  isLeader,
  sendSocketMessage,
  canStartGame,
  leaveRoom,
  friendsForInvite,
  invitingFriendIdSet,
  pendingInviteFriendIdSet,
  sendFriendInvite,
  settingsLocked,
  settingsForm,
  setSettingsForm,
  updateSettingsField,
  updateLeaderSettings,
  countdown,
  me,
  coopTeams,
  myTeamId,
  getTeamPlayers,
  getUnassignedPlayers,
  teamNameDrafts,
  teamNameLocks,
  updateTeamName,
  commitTeamName,
  assignMeToTeam,
  teamsValid,
}) {
  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <RoomCodeCard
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
      />

      {isLeader && isLobbyState ? (
        <InviteFriendsCard
          friendsForInvite={friendsForInvite}
          invitingFriendIdSet={invitingFriendIdSet}
          pendingInviteFriendIdSet={pendingInviteFriendIdSet}
          sendFriendInvite={sendFriendInvite}
        />
      ) : null}

      {isLobbyState && (
        <div className="grid gap-6 lg:grid-cols-2">
          <LobbyMembersCard
            roomState={roomState}
            me={me}
            settingsForm={settingsForm}
            coopTeams={coopTeams}
            isLeader={isLeader}
            myTeamId={myTeamId}
            sendSocketMessage={sendSocketMessage}
            getTeamPlayers={getTeamPlayers}
            getUnassignedPlayers={getUnassignedPlayers}
            teamNameDrafts={teamNameDrafts}
            teamNameLocks={teamNameLocks}
            updateTeamName={updateTeamName}
            commitTeamName={commitTeamName}
            assignMeToTeam={assignMeToTeam}
            teamsValid={teamsValid}
          />

          <RoomSettingsCard
            isLeader={isLeader}
            settingsLocked={settingsLocked}
            settingsForm={settingsForm}
            setSettingsForm={setSettingsForm}
            updateSettingsField={updateSettingsField}
            updateLeaderSettings={updateLeaderSettings}
          />
        </div>
      )}

      {roomState?.state === "countdown" ? (
        <RoomCountdownCard countdown={countdown} />
      ) : null}
    </m.div>
  );
}
