import { m, AnimatePresence } from "framer-motion";
import { StableLabel } from "@/components/ui/stable-label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  UserMultiple02Icon,
  Clock01Icon,
  HashtagIcon,
  Settings01Icon,
} from "hugeicons-react";
import {
  COOP_MODES,
  GAME_MODES,
  ROOM_SETTING_LIMITS,
  sanitizeRoomCode,
} from "./room-utils";

export function CreateRoomHeader() {
  return (
    <m.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-b border-border/50 pb-6"
    >
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
        Private Game
      </p>
      <h1 className="mt-2 font-sans text-2xl font-semibold tracking-tight sm:text-3xl">
        Room Lobby
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a room, invite friends, and compete without affecting ratings.
      </p>
    </m.div>
  );
}

function ModeSelectCard({ icon, label, title, selected, onSelect }) {
  return (
    <m.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className="text-left"
    >
      <Card
        className={`h-full transition-all duration-200 ${
          selected
            ? "border-primary bg-primary"
            : "border-border/50 hover:border-border"
        }`}
      >
        <CardHeader className="gap-2 pb-3">
          <div className="flex items-center gap-2">
            <div className={`rounded-md p-2 ${selected ? "" : "bg-muted"}`}>
              {icon}
            </div>
            <p className={`font-mono text-xs uppercase tracking-[0.15em] ${selected ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
              {label}
            </p>
          </div>
          <CardTitle className={`font-sans text-lg ${selected ? "text-primary-foreground" : ""}`}>{title}</CardTitle>
        </CardHeader>
      </Card>
    </m.button>
  );
}

function CreateRoomForm({
  settingsForm,
  setSettingsForm,
  updateSettingsField,
  createRoom,
  busy,
  userLoading,
}) {
  return (
    <m.div
      key="create"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-1 flex-col"
    >
      <Card className="relative flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(-45deg,var(--border)_0_0.9px,transparent_0.9px_12px)] dark:bg-[repeating-linear-gradient(-45deg,#1f1f1f_0_0.9px,transparent_0.9px_12px)]"
        />
        <CardHeader className="relative">
          <CardTitle className="font-sans text-lg">Room Settings</CardTitle>
        </CardHeader>
        <CardContent className="relative space-y-6">
          {/* Game Mode Selection */}
          <div className="space-y-3">
            <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
              Game Mode
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
              {GAME_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSettingsForm((prev) => ({ ...prev, gameMode: mode.id }))}
                  className={`flex h-14 items-center justify-center rounded-md border px-3 text-lg transition-all ${
                    settingsForm.gameMode === mode.id
                      ? "border-primary bg-primary"
                      : "border-border/50 bg-input hover:border-border"
                  }`}
                >
                  <span className={`text-sm font-semibold sm:text-base ${settingsForm.gameMode === mode.id ? "text-primary-foreground" : ""}`}>{mode.label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {GAME_MODES.find((m) => m.id === settingsForm.gameMode)?.description}
            </p>
          </div>

          {/* Settings Grid */}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-2.5">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <UserMultiple02Icon className="h-3.5 w-3.5" /> Max Players
              </span>
              <Input
                type="number"
                inputMode="numeric"
                min={ROOM_SETTING_LIMITS.maxPlayers.min}
                max={ROOM_SETTING_LIMITS.maxPlayers.max}
                value={settingsForm.maxPlayers}
                onChange={(e) => updateSettingsField("maxPlayers", e.target.value)}
                className="h-14 bg-input text-center text-lg dark:bg-input"
              />
            </label>

            <label className="space-y-2.5">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <Clock01Icon className="h-3.5 w-3.5" /> Round Time (s)
              </span>
              <Input
                type="number"
                inputMode="numeric"
                min={ROOM_SETTING_LIMITS.roundTimeSeconds.min}
                max={ROOM_SETTING_LIMITS.roundTimeSeconds.max}
                value={settingsForm.roundTimeSeconds}
                onChange={(e) => updateSettingsField("roundTimeSeconds", e.target.value)}
                className="h-14 bg-input text-center text-lg dark:bg-input"
              />
            </label>

            <label className="space-y-2.5">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <HashtagIcon className="h-3.5 w-3.5" /> Word Count
              </span>
              <Input
                type="number"
                inputMode="numeric"
                min={ROOM_SETTING_LIMITS.wordCount.min}
                max={ROOM_SETTING_LIMITS.wordCount.max}
                value={settingsForm.wordCount}
                onChange={(e) => updateSettingsField("wordCount", e.target.value)}
                className="h-14 bg-input text-center text-lg dark:bg-input"
              />
            </label>
          </div>

          {settingsForm.gameMode === "coop" ? (
            <div className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                Coop Mode
              </p>
              <div className="grid grid-cols-2 gap-3">
                {COOP_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        coopMode: mode.id,
                      }))
                    }
                    className={`flex h-20 flex-col justify-center rounded-md border px-4 py-2 text-left text-sm transition-all ${
                      settingsForm.coopMode === mode.id
                        ? "border-primary bg-primary"
                        : "border-border/50 bg-input hover:border-border"
                    }`}
                  >
                    <p className={`font-semibold ${settingsForm.coopMode === mode.id ? "text-primary-foreground" : ""}`}>{mode.label}</p>
                    <p className={`mt-1 text-xs ${settingsForm.coopMode === mode.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{mode.description}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Private games don't affect your rating.
            </p>
            <Button onClick={createRoom} disabled={busy || userLoading} className="w-full sm:w-auto">
              <StableLabel
                active={busy ? 1 : 0}
                labels={[
                  "Create Room",
                  <>
                    <Spinner className="size-4 text-current" />
                    Creating...
                  </>,
                ]}
              />
            </Button>
          </div>
        </CardContent>
      </Card>
    </m.div>
  );
}

function JoinRoomForm({ joinCode, setJoinCode, joinRoom, userLoading, wsStatus }) {
  return (
    <m.div
      key="join"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-1 flex-col"
    >
      <Card className="relative flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(-45deg,var(--border)_0_0.9px,transparent_0.9px_12px)] dark:bg-[repeating-linear-gradient(-45deg,#1f1f1f_0_0.9px,transparent_0.9px_12px)]"
        />
        <CardHeader className="relative">
          <CardTitle className="font-sans text-lg">Enter Room Code</CardTitle>
        </CardHeader>
        <CardContent className="relative flex flex-1 flex-col justify-center gap-8">
          <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
            <Input
              value={joinCode}
              onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
              placeholder="ABC123"
              maxLength={6}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="characters"
              autoCorrect="off"
              enterKeyHint="go"
              className="h-12 text-center font-mono text-xl uppercase tracking-[0.3em] bg-input dark:bg-input"
            />
            <Button onClick={joinRoom} disabled={userLoading} className="h-12 w-full text-base">
              Join Room
            </Button>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Status: {wsStatus === "idle" ? "Ready to connect" : wsStatus}
          </p>
        </CardContent>
      </Card>
    </m.div>
  );
}

export function RoomEntryScreen({
  entryMode,
  setEntryMode,
  settingsForm,
  setSettingsForm,
  updateSettingsField,
  createRoom,
  busy,
  userLoading,
  joinCode,
  setJoinCode,
  joinRoom,
  wsStatus,
}) {
  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-1 flex-col space-y-6"
    >
      {/* Mode Selection Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <ModeSelectCard
          icon={<Settings01Icon className={`h-4 w-4 ${entryMode === "create" ? "text-primary-foreground" : ""}`} />}
          label="Create"
          title="Create a New Room"
          selected={entryMode === "create"}
          onSelect={() => setEntryMode("create")}
        />
        <ModeSelectCard
          icon={<UserMultiple02Icon className={`h-4 w-4 ${entryMode === "join" ? "text-primary-foreground" : ""}`} />}
          label="Join"
          title="Join with Code"
          selected={entryMode === "join"}
          onSelect={() => setEntryMode("join")}
        />
      </div>

      {/* Create/Join Forms */}
      {/* react-doctor-disable-next-line motion-animate-presence-must-outlive-child -- AP stays mounted while children swap between create/join (corrected form); only the whole forms section unmounts on joining a room, a screen-level transition where no exit anim is expected */}
      <AnimatePresence mode="wait">
        {entryMode === "create" ? (
          <CreateRoomForm
            settingsForm={settingsForm}
            setSettingsForm={setSettingsForm}
            updateSettingsField={updateSettingsField}
            createRoom={createRoom}
            busy={busy}
            userLoading={userLoading}
          />
        ) : (
          <JoinRoomForm
            joinCode={joinCode}
            setJoinCode={setJoinCode}
            joinRoom={joinRoom}
            userLoading={userLoading}
            wsStatus={wsStatus}
          />
        )}
      </AnimatePresence>
    </m.div>
  );
}
