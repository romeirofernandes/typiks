import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { TypeGraph } from "@/components/charts/TypeGraph";
import GuestUpgradePrompt from "@/components/auth/GuestUpgradePrompt";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { NumberRoll } from "@/components/motion/number-roll";
import { StableLabel } from "@/components/ui/stable-label";
import { formatCount, formatPercent } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  NEXT_WORD_CONDITIONS,
  SUBMIT_KEY_OPTIONS,
} from "@/lib/player-preferences";
import { COUNTRIES } from "@/lib/countries";
import { RATING_TIERS } from "@/lib/player-meta";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PROFILE_GRAPH_DAYS, UNSET_OPTION_VALUE } from "./profile/profile-utils";
import { useProfileSettings } from "./profile/useProfileSettings";
import { UsernameDialog } from "./profile/UsernameDialog";

function ProfileIdentitySection({
  currentUser,
  username,
  profileStats,
  currentTier,
  setUsernameDraft,
  setUsernameError,
  setIsUsernameDialogOpen,
  setShowConnectAccount,
}) {
  const openUsernameDialog = () => {
    setUsernameDraft(username);
    setUsernameError("");
    setIsUsernameDialogOpen(true);
  };

  return (
    <m.section
      {...enterAt(1)}
      className="flex flex-col gap-4 rounded-md border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex min-w-0 items-center gap-4">
        <UserAvatar
          username={username}
          size="xl"
          plain
          expandOnClick
          className="transition-transform duration-200 hover:scale-105"
        />
        <div className="min-w-0">
          <p className="font-sans text-2xl font-semibold wrap-anywhere">{username}</p>
          <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
            {currentUser?.email || "Guest account, progress lives on this device"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`rounded-sm border px-1.5 py-0.5 text-xs font-medium ${currentTier.color}`}>{currentTier.label}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatCount(profileStats.gamesPlayed)} games · {formatPercent(profileStats.winRate)} won
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 min-[420px]:flex-row sm:flex-col lg:flex-row">
        <Button type="button" variant="outline" onClick={openUsernameDialog}>
          Change username
        </Button>
        {!currentUser?.email ? (
          <Button type="button" onClick={() => setShowConnectAccount(true)}>
            Connect account
          </Button>
        ) : null}
      </div>
    </m.section>
  );
}

// Ladder, lowest tier on the left: tiers you've passed are filled, the one
// you're in fills by progress, the rest wait in grey
function ProfileTierSection({ currentTier, nextTier, tierProgressPercent, profileStats }) {
  const ladder = [...RATING_TIERS].reverse();
  const currentIndex = ladder.findIndex((tier) => tier.label === currentTier.label);
  const rating = Number(profileStats.rating || 0);

  return (
    <m.section {...enterAt(2)} className="rounded-md border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Tier</p>
          <h2 className="mt-1 font-sans text-xl font-semibold">{currentTier.label}</h2>
          <p className="mt-1 max-w-prose text-sm text-pretty text-muted-foreground">{currentTier.description}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-sans text-4xl font-semibold leading-none">
            <NumberRoll value={rating} />
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {nextTier ? `${Math.max(0, nextTier.min - rating)} to ${nextTier.label}` : "Top tier reached"}
          </p>
        </div>
      </div>

      <ol className="mt-5 grid grid-cols-3 gap-x-1.5 gap-y-4 sm:grid-cols-6">
        {ladder.map((tier, index) => {
          const fill = index < currentIndex ? 1 : index === currentIndex ? tierProgressPercent / 100 : 0;
          const current = index === currentIndex;
          return (
            <li key={tier.label} className="min-w-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full w-full origin-left bg-primary transition-transform duration-300 ease-out"
                        style={{ transform: `scaleX(${fill})` }}
                      />
                    </span>
                    <span className={`mt-2 block truncate text-xs ${current ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                      {tier.label}
                    </span>
                    <span className="block text-[11px] text-muted-foreground tabular-nums">{tier.min}+</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent sideOffset={6} className="max-w-64">
                  {tier.description}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ol>
    </m.section>
  );
}

function SettingRow({ label, description, htmlFor, children }) {
  return (
    <div className="grid gap-3 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
        {description ? <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ProfileLocationRow({
  playerPreferences,
  handleCountryChange,
  isLocationEditing,
  setIsLocationEditing,
  isSavingLocation,
  handleSaveLocation,
}) {
  return (
    <SettingRow label="Country" description="Puts you on The Globe. Shown to everyone." htmlFor="country-select">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <SearchableSelect
            id="country-select"
            value={playerPreferences.country || ""}
            onValueChange={handleCountryChange}
            options={COUNTRIES.map((c) => ({ value: c, label: c }))}
            placeholder="Select country"
            disabled={!isLocationEditing}
          />
        </div>
        {isLocationEditing ? (
          <Button type="button" onClick={handleSaveLocation} disabled={isSavingLocation} className="shrink-0">
            <StableLabel labels={["Save", "Saving..."]} active={isSavingLocation ? 1 : 0} />
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={() => setIsLocationEditing(true)} className="shrink-0">
            <StableLabel labels={["Edit", "Saving..."]} active={0} />
          </Button>
        )}
      </div>
    </SettingRow>
  );
}

function ProfilePreferencesRows({
  playerPreferences,
  updatePreference,
  submitKeyOne,
  submitKeyTwo,
  updateSubmitKey,
}) {
  const manual = playerPreferences.nextWordCondition === NEXT_WORD_CONDITIONS.manual;
  return (
    <>
      <SettingRow
        label="Next word"
        description="Move on with a submit key, or jump ahead as soon as the word is right."
        htmlFor="next-word-condition"
      >
        <Select
          value={playerPreferences.nextWordCondition}
          onValueChange={(value) => updatePreference("nextWordCondition", value)}
        >
          <SelectTrigger id="next-word-condition" className="w-full">
            <SelectValue className="min-w-0 flex-1 truncate" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NEXT_WORD_CONDITIONS.manual}>Use submit key</SelectItem>
            <SelectItem value={NEXT_WORD_CONDITIONS.auto}>Auto-advance when word is correct</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>

      <SettingRow
        label="Submit keys"
        description={manual ? "Either key submits the current word." : "Only used with the submit key setting."}
        htmlFor="submit-key-one"
      >
        <div className="grid grid-cols-2 gap-2">
          <Select value={submitKeyOne} onValueChange={(value) => updateSubmitKey(0, value)} disabled={!manual}>
            <SelectTrigger id="submit-key-one" aria-label="Submit key 1" className="w-full">
              <SelectValue className="min-w-0 flex-1 truncate" />
            </SelectTrigger>
            <SelectContent>
              {SUBMIT_KEY_OPTIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={submitKeyTwo} onValueChange={(value) => updateSubmitKey(1, value)} disabled={!manual}>
            <SelectTrigger id="submit-key-two" aria-label="Submit key 2" className="w-full">
              <SelectValue placeholder="Not set" className="min-w-0 flex-1 truncate" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNSET_OPTION_VALUE}>Not set</SelectItem>
              {SUBMIT_KEY_OPTIONS.flatMap((option) =>
                option.id === submitKeyOne
                  ? []
                  : [
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>,
                    ]
              )}
            </SelectContent>
          </Select>
        </div>
      </SettingRow>
    </>
  );
}

const Profile = () => {
  const {
    currentUser,
    username,
    profileStats,
    currentTier,
    nextTier,
    tierProgressPercent,
    playerPreferences,
    submitKeyOne,
    submitKeyTwo,
    activityData,
    maxCount,
    isLocationEditing,
    setIsLocationEditing,
    isSavingLocation,
    handleCountryChange,
    handleSaveLocation,
    isUsernameDialogOpen,
    setIsUsernameDialogOpen,
    usernameDraft,
    setUsernameDraft,
    usernameError,
    setUsernameError,
    usernameAvailability,
    isSavingUsername,
    handleSaveUsername,
    updatePreference,
    updateSubmitKey,
    showConnectAccount,
    setShowConnectAccount,
  } = useProfileSettings();

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex flex-col gap-4">
        <PageHeader eyebrow="Account" title="Profile" />

        <ProfileIdentitySection
          currentUser={currentUser}
          username={username}
          profileStats={profileStats}
          currentTier={currentTier}
          setUsernameDraft={setUsernameDraft}
          setUsernameError={setUsernameError}
          setIsUsernameDialogOpen={setIsUsernameDialogOpen}
          setShowConnectAccount={setShowConnectAccount}
        />

        <ProfileTierSection
          currentTier={currentTier}
          nextTier={nextTier}
          tierProgressPercent={tierProgressPercent}
          profileStats={profileStats}
        />

        <m.section {...enterAt(3)}>
          <TypeGraph
            title="Type Graph"
            activityData={activityData}
            maxDailyCount={maxCount}
            days={PROFILE_GRAPH_DAYS}
          />
        </m.section>

        <m.section {...enterAt(4)} className="rounded-md border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 font-sans text-sm font-semibold sm:px-5">Settings</h2>
          <div className="divide-y divide-border">
            <ProfileLocationRow
              playerPreferences={playerPreferences}
              handleCountryChange={handleCountryChange}
              isLocationEditing={isLocationEditing}
              setIsLocationEditing={setIsLocationEditing}
              isSavingLocation={isSavingLocation}
              handleSaveLocation={handleSaveLocation}
            />
            <ProfilePreferencesRows
              playerPreferences={playerPreferences}
              updatePreference={updatePreference}
              submitKeyOne={submitKeyOne}
              submitKeyTwo={submitKeyTwo}
              updateSubmitKey={updateSubmitKey}
            />
          </div>
        </m.section>
      </div>

        <UsernameDialog
          isUsernameDialogOpen={isUsernameDialogOpen}
          setIsUsernameDialogOpen={setIsUsernameDialogOpen}
          username={username}
          usernameDraft={usernameDraft}
          setUsernameDraft={setUsernameDraft}
          usernameError={usernameError}
          setUsernameError={setUsernameError}
          usernameAvailability={usernameAvailability}
          isSavingUsername={isSavingUsername}
          handleSaveUsername={handleSaveUsername}
        />

        <GuestUpgradePrompt
          open={showConnectAccount}
          onOpenChange={setShowConnectAccount}
        />
    </TooltipProvider>
  );
};

export default Profile;