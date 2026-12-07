import { m } from "framer-motion";
import { StableLabel } from "@/components/ui/stable-label";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { enterAt } from "@/lib/ease";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  UserMultiple02Icon,
  Clock01Icon,
  HashtagIcon,
} from "hugeicons-react";
import {
  COOP_MODES,
  GAME_MODES,
  ROOM_SETTING_LIMITS,
  sanitizeRoomCode,
} from "./room-utils";

export function CreateRoomHeader() {
  return (
    <PageHeader
      eyebrow="Private Game"
      title="Room Lobby"
      description="Create a room, invite friends, and race without touching your rating."
    />
  );
}

const ENTRY_OPTIONS = [
  { value: "create", label: "Create a room" },
  { value: "join", label: "Join with code" },
];
const GAME_MODE_OPTIONS = GAME_MODES.map((mode) => ({ value: mode.id, label: mode.label }));
const COOP_MODE_OPTIONS = COOP_MODES.map((mode) => ({ value: mode.id, label: mode.label }));

function FieldLabel({ icon, children }) {
  const Icon = icon;
  return (
    <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
      {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
      {children}
    </span>
  );
}

function NumberField({ icon, label, limits, value, onChange }) {
  return (
    <label className="flex flex-col gap-2">
      <FieldLabel icon={icon}>{label}</FieldLabel>
      <Input
        type="number"
        inputMode="numeric"
        min={limits.min}
        max={limits.max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 text-center text-lg tabular-nums"
      />
      <span className="text-[11px] text-muted-foreground tabular-nums">
        {limits.min}–{limits.max}
      </span>
    </label>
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
  const gameMode = GAME_MODES.find((mode) => mode.id === settingsForm.gameMode);
  const coopMode = COOP_MODES.find((mode) => mode.id === settingsForm.coopMode);
  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            <FieldLabel>Game mode</FieldLabel>
            <SegmentedControl
              aria-label="Game mode"
              value={settingsForm.gameMode}
              onChange={(value) => setSettingsForm((prev) => ({ ...prev, gameMode: value }))}
              options={GAME_MODE_OPTIONS}
            />
            <p className="min-h-[1lh] text-xs text-muted-foreground">{gameMode?.description}</p>
          </div>

          {/* coop's sub-mode sits beside game mode, held invisible for free-for-all so the form doesn't jump */}
          <div className={`flex flex-col gap-2.5 ${settingsForm.gameMode === "coop" ? "" : "invisible max-lg:hidden"}`}>
            <FieldLabel>Coop mode</FieldLabel>
            <SegmentedControl
              aria-label="Coop mode"
              value={settingsForm.coopMode}
              onChange={(value) => setSettingsForm((prev) => ({ ...prev, coopMode: value }))}
              options={COOP_MODE_OPTIONS}
            />
            <p className="min-h-[1lh] text-xs text-muted-foreground">{coopMode?.description}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <NumberField
            icon={UserMultiple02Icon}
            label="Players"
            limits={ROOM_SETTING_LIMITS.maxPlayers}
            value={settingsForm.maxPlayers}
            onChange={(value) => updateSettingsField("maxPlayers", value)}
          />
          <NumberField
            icon={Clock01Icon}
            label="Seconds"
            limits={ROOM_SETTING_LIMITS.roundTimeSeconds}
            value={settingsForm.roundTimeSeconds}
            onChange={(value) => updateSettingsField("roundTimeSeconds", value)}
          />
          <NumberField
            icon={HashtagIcon}
            label="Words"
            limits={ROOM_SETTING_LIMITS.wordCount}
            value={settingsForm.wordCount}
            onChange={(value) => updateSettingsField("wordCount", value)}
          />
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-sm text-muted-foreground">Private games don&apos;t affect your rating.</p>
        <Button onClick={createRoom} disabled={busy || userLoading} className="h-11 w-full sm:w-auto">
          <StableLabel
            active={busy ? 1 : 0}
            labels={[
              "Create room",
              <>
                <Spinner className="size-4 text-current" />
                Creating...
              </>,
            ]}
          />
        </Button>
      </div>
    </section>
  );
}

function JoinRoomForm({ joinCode, setJoinCode, joinRoom, userLoading, wsStatus }) {
  return (
    <section className="flex flex-col items-center justify-center gap-6 rounded-md border border-border bg-card p-6 py-12">
      <div className="text-center">
        <h2 className="font-sans text-lg font-semibold">Enter a room code</h2>
        <p className="mt-1 text-sm text-muted-foreground">Six characters, from whoever made the room.</p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Input
          aria-label="Room code"
          value={joinCode}
          onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") joinRoom();
          }}
          placeholder="ABC123"
          maxLength={6}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          autoCorrect="off"
          enterKeyHint="go"
          className="h-14 text-center font-mono text-2xl uppercase tracking-[0.4em]"
        />
        <Button onClick={joinRoom} disabled={userLoading} className="h-11 w-full">
          Join room
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Status: {wsStatus === "idle" ? "Ready to connect" : wsStatus}
      </p>
    </section>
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
    <m.div {...enterAt(1)} className="flex flex-1 flex-col gap-3">
      <SegmentedControl
        aria-label="Create or join"
        value={entryMode}
        onChange={setEntryMode}
        options={ENTRY_OPTIONS}
        className="w-full sm:w-96"
      />

      {/* Create/Join Forms */}
      {/* forms swap in place (the new one fades up); no exit wait, so the card never sits empty */}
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
    </m.div>
  );
}
