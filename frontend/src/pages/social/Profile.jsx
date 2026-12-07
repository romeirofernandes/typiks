import { m } from "framer-motion";
import { TypeGraph } from "@/components/charts/TypeGraph";
import GuestUpgradePrompt from "@/components/auth/GuestUpgradePrompt";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  getSubmitKeyOptionById,
  NEXT_WORD_CONDITIONS,
  SUBMIT_KEY_OPTIONS,
} from "@/lib/player-preferences";
import { COUNTRIES } from "@/lib/countries";
import { RATING_TIERS } from "@/lib/player-meta";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PROFILE_GRAPH_DAYS, UNSET_OPTION_VALUE } from "./profile/profile-utils";
import { useProfileSettings } from "./profile/useProfileSettings";
import { UsernameDialog } from "./profile/UsernameDialog";

function ProfileHeader({ reduceMotion }) {
  return (
    <m.header
      initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.06 }}
      className="border-b border-border/70 pb-4"
    >
      <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Account</p>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Profile</h1>
    </m.header>
  );
}

function ProfileIdentitySection({
  reduceMotion,
  currentUser,
  username,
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
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12 }}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      <div className="rounded-lg border border-border/70 bg-background/40 p-3">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Username
        </p>
        <div className="mt-1 flex items-center gap-3">
          <UserAvatar
            username={username}
            size="lg"
            plain
            expandOnClick
            className="transition-transform duration-200 hover:scale-105"
          />
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="min-w-0 font-sans text-lg font-semibold wrap-anywhere">{username}</p>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={openUsernameDialog}
            >
              Change
            </Button>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border/70 bg-background/40 p-3">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Email
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-foreground wrap-anywhere">
            {currentUser?.email || "No email available"}
          </p>
          {!currentUser?.email ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConnectAccount(true)}
            >
              Connect account
            </Button>
          ) : null}
        </div>
      </div>
    </m.section>
  );
}

function ProfileTierSection({
  reduceMotion,
  currentTier,
  nextTier,
  tierProgressPercent,
  profileStats,
}) {
  return (
    <m.section
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.18 }}
      className="space-y-4 rounded-lg border border-border/70 bg-background/40 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
            Tier Progression
          </p>
          <h2 className="mt-1 text-lg font-semibold">{currentTier.label}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{currentTier.description}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Rating</p>
          <p className="font-mono text-2xl font-bold tabular-nums">{profileStats.rating}</p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${tierProgressPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{currentTier.min} floor</span>
          <span>
            {nextTier
              ? `${Math.max(0, nextTier.min - Number(profileStats.rating || 0))} to ${nextTier.label}`
              : "Top tier reached"}
          </span>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {RATING_TIERS.map((tier) => {
          const active = tier.label === currentTier.label;
          return (
            <Tooltip key={tier.label}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className={`rounded-md border px-3 py-2 text-left transition-colors ${
                    active
                      ? `${tier.color} ring-1 ring-primary/20`
                      : "border-border/70 bg-card/30 hover:bg-card/50"
                  }`}
                >
                  <p className="text-sm font-semibold">{tier.label}</p>
                  <p className="text-xs text-muted-foreground">{tier.min}+</p>
                </button>
              </TooltipTrigger>
              <TooltipContent sideOffset={6} className="max-w-64">
                {tier.description}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </m.section>
  );
}

function ProfileLocationSection({
  reduceMotion,
  playerPreferences,
  handleCountryChange,
  isLocationEditing,
  setIsLocationEditing,
  isSavingLocation,
  handleSaveLocation,
  activityData,
  maxCount,
}) {
  return (
    <m.section
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.24 }}
      className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(290px,360px)_minmax(0,1fr)]"
    >
      <div className="h-full space-y-5 rounded-lg border border-border/70 bg-background/40 p-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
            For The Globe
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="country-select">Country</Label>
            <SearchableSelect
              id="country-select"
              value={playerPreferences.country || ""}
              onValueChange={handleCountryChange}
              options={COUNTRIES.map((c) => ({ value: c, label: c }))}
              placeholder="Select country"
              disabled={!isLocationEditing}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsLocationEditing(true)}
              disabled={isLocationEditing || isSavingLocation}
            >
              Edit
            </Button>
            <Button
              type="button"
              onClick={handleSaveLocation}
              disabled={!isLocationEditing || isSavingLocation}
            >
              {isSavingLocation ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </div>

      <div className="h-full rounded-lg border border-border/70 bg-background/40 p-4">
        <TypeGraph
          title="Type Graph"
          activityData={activityData}
          maxDailyCount={maxCount}
          days={PROFILE_GRAPH_DAYS}
        />
      </div>
    </m.section>
  );
}

function ProfilePreferencesSection({
  reduceMotion,
  playerPreferences,
  updatePreference,
  submitKeyOne,
  submitKeyTwo,
  updateSubmitKey,
}) {
  return (
    <m.section
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.3 }}
      className="rounded-lg border border-border/70 bg-background/40 p-4"
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,1fr)_170px_170px]">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="next-word-condition">Next Word Condition</Label>
          <Select
            value={playerPreferences.nextWordCondition}
            onValueChange={(value) =>
              updatePreference("nextWordCondition", value)
            }
          >
            <SelectTrigger id="next-word-condition">
              <SelectValue className="min-w-0 flex-1 truncate" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NEXT_WORD_CONDITIONS.manual}>Use submit key</SelectItem>
              <SelectItem value={NEXT_WORD_CONDITIONS.auto}>
                Auto-advance when word is correct
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor="submit-key-one">Key 1</Label>
          <Select
            value={submitKeyOne}
            onValueChange={(value) => updateSubmitKey(0, value)}
            disabled={playerPreferences.nextWordCondition !== NEXT_WORD_CONDITIONS.manual}
          >
            <SelectTrigger id="submit-key-one">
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
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor="submit-key-two">Key 2</Label>
          <Select
            value={submitKeyTwo}
            onValueChange={(value) => updateSubmitKey(1, value)}
            disabled={playerPreferences.nextWordCondition !== NEXT_WORD_CONDITIONS.manual}
          >
            <SelectTrigger id="submit-key-two">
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
      </div>

      {playerPreferences.nextWordCondition === NEXT_WORD_CONDITIONS.manual && (
        <p className="mt-3 text-xs text-muted-foreground">
          Active submit keys: {getSubmitKeyOptionById(submitKeyOne).label}
          {submitKeyTwo !== UNSET_OPTION_VALUE
            ? `, ${getSubmitKeyOptionById(submitKeyTwo).label}`
            : ""}
        </p>
      )}
    </m.section>
  );
}

const Profile = () => {
  const {
    reducerMotion,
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
      <div className="flex h-full items-start">
      <m.div
        initial={{ opacity: 0, y: reducerMotion ? 0 : -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full space-y-6"
      >
        <ProfileHeader reduceMotion={reducerMotion} />

        <ProfileIdentitySection
          reduceMotion={reducerMotion}
          currentUser={currentUser}
          username={username}
          setUsernameDraft={setUsernameDraft}
          setUsernameError={setUsernameError}
          setIsUsernameDialogOpen={setIsUsernameDialogOpen}
          setShowConnectAccount={setShowConnectAccount}
        />

        <ProfileTierSection
          reduceMotion={reducerMotion}
          currentTier={currentTier}
          nextTier={nextTier}
          tierProgressPercent={tierProgressPercent}
          profileStats={profileStats}
        />

        <ProfileLocationSection
          reduceMotion={reducerMotion}
          playerPreferences={playerPreferences}
          handleCountryChange={handleCountryChange}
          isLocationEditing={isLocationEditing}
          setIsLocationEditing={setIsLocationEditing}
          isSavingLocation={isSavingLocation}
          handleSaveLocation={handleSaveLocation}
          activityData={activityData}
          maxCount={maxCount}
        />

        <ProfilePreferencesSection
          reduceMotion={reducerMotion}
          playerPreferences={playerPreferences}
          updatePreference={updatePreference}
          submitKeyOne={submitKeyOne}
          submitKeyTwo={submitKeyTwo}
          updateSubmitKey={updateSubmitKey}
        />
      </m.div>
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