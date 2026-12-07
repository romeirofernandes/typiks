import { Button } from "@/components/ui/button";
import { StableLabel } from "@/components/ui/stable-label";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
import { CheckmarkCircle01Icon, Cancel01Icon } from "hugeicons-react";

const AVAILABILITY_TEXT = {
  available: "Available",
  taken: "Already taken",
  invalid: "Not a valid username",
};

const AVAILABILITY_TEXT_CLASS = {
  available: "text-emerald-500",
  checking: "text-amber-500",
};

function isRejected(availability) {
  return availability === "taken" || availability === "invalid";
}

function usernameInputClassName(availability) {
  return cn(
    "pr-9",
    availability === "available" &&
      "border-emerald-500/60 focus-visible:ring-emerald-500/30",
    isRejected(availability) &&
      "border-destructive/60 focus-visible:ring-destructive/30"
  );
}

function UsernameStatusIcon({ availability }) {
  if (availability === "available") {
    return (
      <CheckmarkCircle01Icon
        size={16}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500"
      />
    );
  }
  if (isRejected(availability)) {
    return (
      <Cancel01Icon
        size={16}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-destructive"
      />
    );
  }
  if (availability === "checking") {
    return (
      <span className="absolute right-3 top-1/2 size-3 -translate-y-1/2 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-500" />
    );
  }
  return null;
}

// One reserved line under the input for availability or the save error, so
// the footer buttons don't hop as the status appears/clears while typing.
function UsernameStatusText({ availability, usernameError }) {
  const text = usernameError
    ? usernameError
    : availability === "idle"
      ? ""
      : AVAILABILITY_TEXT[availability] ?? "Checking...";

  return (
    <p
      aria-live="polite"
      className={cn(
        "min-h-4 text-xs",
        usernameError
          ? "text-destructive"
          : AVAILABILITY_TEXT_CLASS[availability] ?? "text-destructive"
      )}
    >
      {text}
    </p>
  );
}

export function UsernameDialog({
  isUsernameDialogOpen,
  setIsUsernameDialogOpen,
  username,
  usernameDraft,
  setUsernameDraft,
  usernameError,
  setUsernameError,
  usernameAvailability,
  isSavingUsername,
  handleSaveUsername,
}) {
  return (
    <AlertDialog open={isUsernameDialogOpen} onOpenChange={setIsUsernameDialogOpen}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Change username</AlertDialogTitle>
        </AlertDialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveUsername();
          }}
          className="space-y-3"
        >
          <div className="flex justify-center">
            <UserAvatar username={usernameDraft.trim() || username} size="xl" plain />
          </div>
          <div className="space-y-1">
            <div className="relative">
              <Input
                id="profile-username"
                type="text"
                value={usernameDraft}
                onChange={(e) => {
                  setUsernameDraft(e.target.value);
                  setUsernameError("");
                }}
                minLength={3}
                maxLength={24}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={usernameInputClassName(usernameAvailability)}
              />
              <UsernameStatusIcon availability={usernameAvailability} />
            </div>
            <UsernameStatusText
              availability={usernameAvailability}
              usernameError={usernameError}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSavingUsername}>Cancel</AlertDialogCancel>
            <Button type="submit" disabled={isSavingUsername}>
              <StableLabel active={isSavingUsername ? 1 : 0} labels={["Save Username", "Saving..."]} />
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
