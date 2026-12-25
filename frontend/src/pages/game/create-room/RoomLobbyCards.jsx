import { m, AnimatePresence } from "framer-motion";
import { EASE_OUT, UI_TRANSITION } from "@/lib/ease";
import { StableLabel } from "@/components/ui/stable-label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Copy01Icon,
  CheckmarkCircle01Icon,
  UserMultiple02Icon,
  Logout01Icon,
  PlayIcon,
  Settings01Icon,
  PlusSignIcon,
  Delete02Icon,
  MailSend01Icon,
  Link01Icon,
} from "hugeicons-react";
import { ROOM_SETTING_LIMITS } from "./room-utils";

export function RoomCodeCard({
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
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="tabular-nums text-xs uppercase tracking-[0.15em] text-muted-foreground">
              Room Code
            </p>
            <div className="flex items-center gap-3">
              <h2 className="font-mono text-3xl font-bold tracking-[0.2em] text-brand">
                {roomCode}
              </h2>
              {isLobbyState && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={copyRoomCode}
                    className="relative h-8 w-8 p-0"
                  >
{/* react-doctor-disable-next-line motion-animate-presence-must-outlive-child -- AP stays mounted while the icon swaps between check/copy (corrected form); it only unmounts when leaving the lobby, a screen-level transition */}
                    <AnimatePresence mode="wait">
                      {copied ? (
                        <m.div
                          key="check"
                          initial={{ scale: 0.95, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.95, opacity: 0, transition: { duration: 0.1, ease: EASE_OUT } }}
                        >
                          <CheckmarkCircle01Icon className="h-4 w-4 text-foreground" />
                        </m.div>
                      ) : (
                        <m.div
                          key="copy"
                          initial={{ scale: 0.95, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.95, opacity: 0, transition: { duration: 0.1, ease: EASE_OUT } }}
                        >
                          <Copy01Icon className="h-4 w-4" />
                        </m.div>
                      )}
                    </AnimatePresence>
                  </Button>
                  {/* react-doctor-disable-next-line motion-animate-presence-must-outlive-child -- AP stays mounted while the 'Copied!' hint toggles on/off (corrected form); only unmounts when leaving the lobby */}
                  <AnimatePresence>
                    {copied && (
                      <m.span
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        className="text-xs text-foreground"
                      >
                        Copied!
                      </m.span>
                    )}
                  </AnimatePresence>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isLobbyState && (
              <Button
                variant="secondary"
                onClick={copyRoomLink}
                className="gap-2"
                disabled={linkCopied}
              >
                <StableLabel
                  active={linkCopied ? 1 : 0}
                  labels={[
                    <>
                      <Link01Icon className="h-4 w-4" />
                      Copy invite link
                    </>,
                    <>
                      <CheckmarkCircle01Icon className="h-4 w-4" />
                      Link copied!
                    </>,
                  ]}
                />
              </Button>
            )}
            {isLeader && isLobbyState && (
              <Button
                onClick={() => sendSocketMessage({ type: "ROOM_START_GAME" })}
                disabled={!canStartGame}
                className="gap-2"
              >
                <PlayIcon className="h-4 w-4" />
                Start Game
              </Button>
            )}
            <Button variant="outline" onClick={leaveRoom} className="gap-2">
              <Logout01Icon className="h-4 w-4" />
              Leave
            </Button>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}

export function InviteFriendsCard({
  friendsForInvite,
  invitingFriendIdSet,
  pendingInviteFriendIdSet,
  sendFriendInvite,
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 font-sans text-base">
          <MailSend01Icon className="h-4 w-4" />
          Invite Friends
        </CardTitle>
      </CardHeader>
      <CardContent>
        {friendsForInvite.length === 0 ? (
          <p className="text-sm text-muted-foreground">No friends available to invite.</p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {friendsForInvite.map((friend) => {
              const isOnline = Boolean(friend.online);
              const isInviting = invitingFriendIdSet.has(friend.id);
              const alreadyInvited = pendingInviteFriendIdSet.has(friend.id);
              const cannotInvite = !isOnline || isInviting || alreadyInvited;

              return (
                <div
                  key={friend.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border/60 bg-card/40 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold">
                      <UserAvatar username={friend.username} size="sm" />
                      <span className="min-w-0 wrap-anywhere">{friend.username}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {friend.rating} rating • {isOnline ? "Online" : "Offline"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="shrink-0"
                    variant={cannotInvite ? "outline" : "default"}
                    disabled={cannotInvite}
                    onClick={() => sendFriendInvite(friend.id)}
                  >
                    <StableLabel
                      active={alreadyInvited ? 2 : isInviting ? 1 : 0}
                      labels={["Invite", "Sending...", "Invited"]}
                    />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function FfaMembersCard({ roomState, me, gameMode, myTeamId, sendSocketMessage }) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center justify-between font-sans text-lg">
          <span className="flex items-center gap-2">
            <UserMultiple02Icon className="h-4 w-4" />
            Players
          </span>
          <span className="tabular-nums text-sm text-muted-foreground">
            {roomState?.memberCount || 0}/{roomState?.settings?.maxPlayers || 0}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {(roomState?.members || []).map((member, index) => (
          <m.div
            key={member.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            // capped so a late joiner in a full room isn't held back
            transition={{ ...UI_TRANSITION, delay: Math.min(index, 4) * 0.04 }}
            className="flex items-center justify-between gap-3 rounded-md border border-border/50 bg-card/50 p-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                member.isLeader ? "bg-primary/20 text-brand" : "bg-muted"
              }`}>
                <UserAvatar username={member.username} size="sm" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">
                  {member.username}
                  {member.isLeader && (
                    <span className="ml-2 whitespace-nowrap tabular-nums text-xs text-brand">LEADER</span>
                  )}
                </p>
                <p className="tabular-nums text-xs text-muted-foreground">
                  {member.rating} rating
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`whitespace-nowrap rounded-full px-3 py-1 tabular-nums text-xs ${
                  member.ready || member.isLeader
                    ? "bg-primary/20 text-brand"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {member.isLeader ? "Ready" : member.ready ? "Ready" : "Waiting"}
              </span>
              {me?.id === member.id && !member.isLeader && (
                <Button
                  variant={me?.ready ? "default" : "ghost"}
                  onClick={() => sendSocketMessage({ type: "ROOM_SET_READY", ready: !me?.ready })}
                  disabled={gameMode === "coop" && !myTeamId}
                  className="h-8 gap-2 px-3"
                  size="sm"
                >
                  {me?.ready ? <CheckmarkCircle01Icon className="h-4 w-4" /> : null}
                  {me?.ready ? "Ready" : gameMode === "coop" && !myTeamId ? "Join Team First" : "Set Ready"}
                </Button>
              )}
            </div>
          </m.div>
        ))}
      </CardContent>
    </Card>
  );
}

export function CoopTeamsCard({
  roomState,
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
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center justify-between font-sans text-lg">
          <span className="flex items-center gap-2">
            <UserMultiple02Icon className="h-4 w-4" />
            Teams
          </span>
          <span className="tabular-nums text-sm text-muted-foreground">
            {roomState?.memberCount || 0} players
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLeader ? (
          <div className="flex items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => sendSocketMessage({ type: "ROOM_ADD_TEAM" })}
              disabled={coopTeams.length >= (roomState?.members?.length || 0)}
            >
              <PlusSignIcon className="h-4 w-4" />
              Add Team
            </Button>
          </div>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-2">
          {coopTeams.map((team) => {
            const players = getTeamPlayers(team.id);
            const isMyTeam = myTeamId === team.id;
            return (
              <div key={team.id} className="space-y-2 rounded-md border border-border/60 bg-card/60 p-3">
                <div className="space-y-2">
                  <p className="tabular-nums text-xs uppercase tracking-[0.1em] text-muted-foreground">
                    {team.id}
                  </p>
                  {isLeader ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={teamNameDrafts[team.id] ?? team.name}
                        onChange={(event) => updateTeamName(team.id, event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitTeamName(team.id);
                          }
                        }}
                        placeholder="Team name"
                        maxLength={24}
                        enterKeyHint="done"
                        className="h-8 flex-1 tabular-nums text-base pointer-fine:text-sm"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant={teamNameLocks[team.id] === false ? "default" : "outline"}
                        className="h-8 px-2"
                        onClick={() => commitTeamName(team.id)}
                      >
                        {teamNameLocks[team.id] === false ? "Lock" : "Locked"}
                      </Button>
                    </div>
                  ) : (
                    <p className="font-semibold wrap-anywhere">{team.name}</p>
                  )}
                </div>
                <Button
                  type="button"
                  variant={isMyTeam ? "default" : "outline"}
                  className="w-full"
                  onClick={() => assignMeToTeam(team.id)}
                >
                  <span className="truncate">{isMyTeam ? "Joined" : `Join ${team.name}`}</span>
                </Button>
                {isLeader && coopTeams.length > 2 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full gap-2 text-destructive hover:text-destructive"
                    disabled={players.length > 0}
                    onClick={() => sendSocketMessage({ type: "ROOM_REMOVE_TEAM", teamId: team.id })}
                  >
                    <Delete02Icon className="h-4 w-4" />
                    Remove Team
                  </Button>
                ) : null}
                <div className="min-h-[90px] space-y-1 rounded-md border border-border/40 p-2">
                  {players.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted-foreground">No players yet</p>
                  ) : (
                    players.map((member) => (
                      <div key={member.id} className="flex items-center justify-between gap-2 rounded bg-muted/40 px-2 py-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                            <UserAvatar username={member.username} size="sm" />
                            <span className="truncate" title={member.username}>{member.username}</span>
                          </span>
                          {member.isLeader && (
                            <span className="tabular-nums text-xs text-brand">LEADER</span>
                          )}
                        </div>
                        {!member.isLeader && (
                          <span className={`tabular-nums text-xs ${member.ready ? "text-brand" : "text-muted-foreground"}`}>
                            {member.ready ? "Ready" : "Waiting"}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {getUnassignedPlayers().length > 0 && (
          <p className="text-center text-xs text-muted-foreground">
            Unassigned: {getUnassignedPlayers().map((member) => member.username).join(", ")}
          </p>
        )}

        {/* Team validation message */}
        {!teamsValid && (
          <p className="text-center text-xs text-destructive">
            Coop requires every player assigned and each team to have at least one player.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function RoomSettingsCard({
  isLeader,
  settingsLocked,
  settingsForm,
  setSettingsForm,
  updateSettingsField,
  updateLeaderSettings,
}) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 font-sans text-lg">
          <Settings01Icon className="h-4 w-4" />
          Room Settings
          {isLeader && <span className="tabular-nums text-xs text-brand">(Leader)</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className={`space-y-4 ${settingsLocked ? "opacity-60" : ""}`}>
        {!isLeader && (
          <p className="text-xs text-muted-foreground">
            Only the room leader can change settings.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-2">
            <span className="tabular-nums text-xs uppercase tracking-[0.1em] text-muted-foreground">
              Max Players
            </span>
            <Input
              type="number"
              inputMode="numeric"
              min={ROOM_SETTING_LIMITS.maxPlayers.min}
              max={ROOM_SETTING_LIMITS.maxPlayers.max}
              value={settingsForm.maxPlayers}
              disabled={settingsLocked}
              onChange={(e) => updateSettingsField("maxPlayers", e.target.value)}
            />
          </label>
          <label className="space-y-2">
            <span className="tabular-nums text-xs uppercase tracking-[0.1em] text-muted-foreground">
              Round Time (s)
            </span>
            <Input
              type="number"
              inputMode="numeric"
              min={ROOM_SETTING_LIMITS.roundTimeSeconds.min}
              max={ROOM_SETTING_LIMITS.roundTimeSeconds.max}
              value={settingsForm.roundTimeSeconds}
              disabled={settingsLocked}
              onChange={(e) => updateSettingsField("roundTimeSeconds", e.target.value)}
            />
          </label>
          <label className="space-y-2">
            <span className="tabular-nums text-xs uppercase tracking-[0.1em] text-muted-foreground">
              Word Count
            </span>
            <Input
              type="number"
              inputMode="numeric"
              min={ROOM_SETTING_LIMITS.wordCount.min}
              max={ROOM_SETTING_LIMITS.wordCount.max}
              value={settingsForm.wordCount}
              disabled={settingsLocked}
              onChange={(e) => updateSettingsField("wordCount", e.target.value)}
            />
          </label>

          {settingsForm.gameMode === "coop" ? (
            <label className="space-y-2">
              <span className="tabular-nums text-xs uppercase tracking-[0.1em] text-muted-foreground">
                Coop Mode
              </span>
              <select
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-base pointer-fine:text-sm"
                value={settingsForm.coopMode}
                disabled={settingsLocked}
                onChange={(event) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    coopMode: event.target.value === "switcher" ? "switcher" : "normal",
                  }))
                }
              >
                <option value="normal">Normal</option>
                <option value="switcher">Switcher</option>
              </select>
            </label>
          ) : null}
        </div>
        {isLeader && !settingsLocked && (
          <Button variant="outline" className="w-full" onClick={updateLeaderSettings}>
            Save Settings
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function RoomCountdownCard({ countdown }) {
  return (
    <m.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <Card className="border-primary/50 bg-primary/5">
        <CardContent className="py-12 text-center">
          <div className="mb-4 flex justify-center">
            <Spinner className="size-6 text-brand" />
          </div>
          <p className="mb-4 tabular-nums text-sm uppercase tracking-[0.2em] text-muted-foreground">
            Game Starting In
          </p>
          <m.div
            key={countdown}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-sans text-7xl font-bold text-brand"
          >
            {countdown === 0 ? "GO!" : countdown}
          </m.div>
        </CardContent>
      </Card>
    </m.div>
  );
}
